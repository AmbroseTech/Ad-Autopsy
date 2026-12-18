"""Creative ingestion, media validation, SSRF URL protection, and library endpoints."""

from __future__ import annotations

from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit, require_workspace_member
from app.core.config import get_settings
from app.core.database import get_db
from app.core.ssrf import SSRFError, validate_external_url
from app.models.entities import Creative, User
from app.schemas.schemas import CreativeOut
from app.services.media_processor import (
    extract_image_metadata,
    extract_video_metadata,
    save_uploaded_bytes,
)

router = APIRouter(prefix="/creatives", tags=["Creatives"])


def _to_creative_out(c: Creative) -> CreativeOut:
    file_url = f"/uploads/{Path(c.file_path).name}" if c.file_path else None
    thumb_url = f"/uploads/{Path(c.thumbnail_path).name}" if c.thumbnail_path else None
    return CreativeOut(
        id=c.id,
        workspace_id=c.workspace_id,
        brand_id=c.brand_id,
        title=c.title,
        creative_type=c.creative_type,
        platform=c.platform,
        objective=c.objective,
        target_audience=c.target_audience,
        headline=c.headline,
        primary_text=c.primary_text,
        cta_text=c.cta_text,
        landing_page_url=c.landing_page_url,
        file_url=file_url,
        thumbnail_url=thumb_url,
        mime_type=c.mime_type,
        file_size_bytes=c.file_size_bytes,
        media_metadata=c.media_metadata or {},
        tags=c.tags or [],
        is_sample=c.is_sample,
        version_number=c.version_number,
        created_at=c.created_at,
    )


@router.get("", response_model=list[CreativeOut])
def list_creatives(
    workspace_id: str = Query(...),
    platform: Optional[str] = Query(default=None),
    creative_type: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    q = db.query(Creative).filter(Creative.workspace_id == workspace_id)
    if platform:
        q = q.filter(Creative.platform == platform.lower())
    if creative_type:
        q = q.filter(Creative.creative_type == creative_type.lower())
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(Creative.title.ilike(like))
    rows = q.order_by(Creative.created_at.desc()).all()
    return [_to_creative_out(c) for c in rows]


@router.post("", response_model=CreativeOut, status_code=status.HTTP_201_CREATED)
async def create_creative(
    workspace_id: str = Form(...),
    title: str = Form(...),
    creative_type: str = Form("image"),
    platform: str = Form("meta"),
    objective: str = Form("conversions"),
    brand_id: Optional[str] = Form(None),
    target_audience: Optional[str] = Form(None),
    headline: Optional[str] = Form(None),
    primary_text: Optional[str] = Form(None),
    cta_text: Optional[str] = Form(None),
    landing_page_url: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    settings = get_settings()

    validated_landing: str | None = None
    if landing_page_url and landing_page_url.strip():
        try:
            validated_landing = validate_external_url(landing_page_url.strip(), resolve_dns=False)
        except SSRFError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    saved_path: str | None = None
    thumb_path: str | None = None
    mime_type: str | None = None
    size_bytes: int | None = None
    metadata: dict = {}

    if file is not None:
        mime_type = (file.content_type or "").lower()
        if mime_type not in settings.allowed_mime_types:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file type '{mime_type}'. Allowed: {', '.join(sorted(settings.allowed_mime_types))}",
            )
        content = await file.read()
        size_bytes = len(content)
        max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
        if size_bytes == 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
        if size_bytes > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds {settings.MAX_UPLOAD_SIZE_MB}MB limit.",
            )

        saved_path, _ = save_uploaded_bytes(content, file.filename, mime_type)
        if mime_type.startswith("image/"):
            creative_type = "image"
            try:
                metadata, thumb_path = extract_image_metadata(saved_path)
            except Exception as exc:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid or corrupted image file: {exc}",
                ) from exc
        elif mime_type.startswith("video/"):
            creative_type = "video"
            metadata, thumb_path = extract_video_metadata(saved_path)

    parsed_tags = [t.strip() for t in (tags or "").split(",") if t.strip()]
    creative = Creative(
        workspace_id=workspace_id,
        brand_id=brand_id or None,
        title=title.strip(),
        creative_type=creative_type.lower(),
        platform=platform.lower(),
        objective=objective.lower(),
        target_audience=target_audience,
        headline=headline,
        primary_text=primary_text,
        cta_text=cta_text,
        landing_page_url=validated_landing,
        file_path=saved_path,
        thumbnail_path=thumb_path,
        mime_type=mime_type,
        file_size_bytes=size_bytes,
        media_metadata=metadata,
        tags=parsed_tags,
    )
    db.add(creative)
    record_audit(
        db,
        action="creative.created",
        resource_type="creative",
        resource_id=creative.id,
        workspace_id=workspace_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(creative)
    return _to_creative_out(creative)


@router.get("/{creative_id}", response_model=CreativeOut)
def get_creative(
    creative_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    creative = db.query(Creative).filter(Creative.id == creative_id).first()
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creative not found.")
    require_workspace_member(creative.workspace_id, current_user, db)
    return _to_creative_out(creative)


@router.delete("/{creative_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_creative(
    creative_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    creative = db.query(Creative).filter(Creative.id == creative_id).first()
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creative not found.")
    require_workspace_member(creative.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    db.delete(creative)
    db.commit()

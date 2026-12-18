"""Workspaces, team invitations, and Brand profiles endpoints."""

from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, record_audit, require_workspace_member
from app.core.database import get_db
from app.core.ssrf import SSRFError, validate_external_url
from app.models.entities import Brand, Invitation, Subscription, User, Workspace, WorkspaceMember
from app.schemas.schemas import (
    BrandCreate,
    BrandOut,
    InvitationCreate,
    WorkspaceCreate,
    WorkspaceOut,
    WorkspaceUpdate,
)
from app.services.billing_service import PLANS

router = APIRouter(tags=["Workspaces & Brands"])


def _slugify(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "workspace"
    return f"{base}-{uuid.uuid4().hex[:6]}"


@router.get("/workspaces", response_model=list[WorkspaceOut])
def list_workspaces(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    memberships = db.query(WorkspaceMember).filter(WorkspaceMember.user_id == current_user.id).all()
    ws_ids = [m.workspace_id for m in memberships]
    if not ws_ids:
        return []
    return db.query(Workspace).filter(Workspace.id.in_(ws_ids)).order_by(Workspace.created_at.desc()).all()


@router.post("/workspaces", response_model=WorkspaceOut, status_code=status.HTTP_201_CREATED)
def create_workspace(
    payload: WorkspaceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws = Workspace(
        name=payload.name.strip(),
        slug=_slugify(payload.name),
        workspace_type=payload.workspace_type,
        currency=payload.currency.upper(),
        agency_brand_name=payload.agency_brand_name,
    )
    db.add(ws)
    db.flush()
    db.add(WorkspaceMember(workspace_id=ws.id, user_id=current_user.id, role="owner"))
    db.add(
        Subscription(
            workspace_id=ws.id,
            plan_code="free",
            status="active",
            monthly_analysis_limit=PLANS["free"]["monthly_analysis_limit"],
        )
    )
    record_audit(db, action="workspace.created", resource_type="workspace", resource_id=ws.id, workspace_id=ws.id, user_id=current_user.id)
    db.commit()
    db.refresh(ws)
    return ws


@router.get("/workspaces/{workspace_id}", response_model=WorkspaceOut)
def get_workspace(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws, _ = require_workspace_member(workspace_id, current_user, db)
    return ws


@router.patch("/workspaces/{workspace_id}", response_model=WorkspaceOut)
def update_workspace(
    workspace_id: str,
    payload: WorkspaceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws, _ = require_workspace_member(workspace_id, current_user, db, allowed_roles={"owner", "admin"})
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(ws, field, val)
    db.commit()
    db.refresh(ws)
    return ws


@router.get("/workspaces/{workspace_id}/members")
def list_members(
    workspace_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    rows = (
        db.query(WorkspaceMember, User)
        .join(User, WorkspaceMember.user_id == User.id)
        .filter(WorkspaceMember.workspace_id == workspace_id)
        .all()
    )
    return [
        {"user_id": u.id, "email": u.email, "full_name": u.full_name, "role": m.role}
        for m, u in rows
    ]


@router.post("/workspaces/{workspace_id}/invitations", status_code=status.HTTP_201_CREATED)
def invite_member(
    workspace_id: str,
    payload: InvitationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db, allowed_roles={"owner", "admin"})
    inv = Invitation(
        workspace_id=workspace_id,
        email=payload.email.lower(),
        role=payload.role,
        token=uuid.uuid4().hex,
    )
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return {"id": inv.id, "email": inv.email, "role": inv.role, "status": inv.status}


# --- Brands ---
@router.get("/brands", response_model=list[BrandOut])
def list_brands(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    return (
        db.query(Brand)
        .filter(Brand.workspace_id == workspace_id)
        .order_by(Brand.created_at.desc())
        .all()
    )


@router.post("/brands", response_model=BrandOut, status_code=status.HTTP_201_CREATED)
def create_brand(
    payload: BrandCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    validated_url = None
    if payload.website_url:
        try:
            validated_url = validate_external_url(payload.website_url, resolve_dns=False)
        except SSRFError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    brand = Brand(
        workspace_id=payload.workspace_id,
        name=payload.name.strip(),
        industry=payload.industry.strip(),
        website_url=validated_url,
        target_audience=payload.target_audience,
        brand_voice=payload.brand_voice,
        primary_color=payload.primary_color,
        value_proposition=payload.value_proposition,
    )
    db.add(brand)
    db.commit()
    db.refresh(brand)
    return brand


@router.delete("/brands/{brand_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_brand(
    brand_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = db.query(Brand).filter(Brand.id == brand_id).first()
    if not brand:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Brand not found.")
    require_workspace_member(brand.workspace_id, current_user, db, allowed_roles={"owner", "admin"})
    db.delete(brand)
    db.commit()

"""Report generation, PDF downloads, and shareable/revocable client links."""

from __future__ import annotations

import secrets
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, record_audit, require_workspace_member
from app.core.database import get_db
from app.models.entities import Analysis, Creative, Report, ReportShare, User
from app.schemas.schemas import ReportCreate, ReportOut, ReportShareOut
from app.services.report_service import generate_autopsy_pdf

router = APIRouter(tags=["Reports & Agency Sharing"])


@router.get("/reports", response_model=list[ReportOut])
def list_reports(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    return (
        db.query(Report)
        .options(selectinload(Report.shares))
        .filter(Report.workspace_id == workspace_id)
        .order_by(Report.created_at.desc())
        .all()
    )


@router.post("/reports", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ws, _ = require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    analysis = (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.findings))
        .filter(Analysis.id == payload.analysis_id, Analysis.workspace_id == payload.workspace_id)
        .first()
    )
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found in workspace.")
    creative = db.query(Creative).filter(Creative.id == analysis.creative_id).first()
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creative not found.")

    title = payload.title.strip() if payload.title else f"Ad Autopsy Report — {creative.title}"
    pdf_path = generate_autopsy_pdf(
        workspace=ws,
        creative=creative,
        analysis=analysis,
        title=title,
        agency_white_label=payload.agency_white_label,
        client_name=payload.client_name,
    )

    snapshot_payload = {
        "brand_header": ws.agency_brand_name if (payload.agency_white_label and ws.agency_brand_name) else "AdAutopsy",
        "creative_title": creative.title,
        "platform": creative.platform,
        "overall_score": analysis.overall_score,
        "grade": analysis.grade,
        "confidence": analysis.confidence,
        "summary": analysis.summary,
        "data_notice": analysis.data_notice,
        "scores": [
            {"dimension": s.dimension, "label": s.label, "score": s.score, "confidence": s.confidence, "rationale": s.rationale}
            for s in analysis.scores
        ],
        "findings": [
            {
                "title": f.title,
                "severity": f.severity,
                "category": f.category,
                "confidence": f.confidence,
                "observation": f.observation,
                "location": f.location,
                "why_it_matters": f.why_it_matters,
                "recommendation": f.recommendation,
                "metric_to_measure": f.metric_to_measure,
            }
            for f in analysis.findings
        ],
    }

    report = Report(
        workspace_id=payload.workspace_id,
        analysis_id=analysis.id,
        title=title,
        report_type=payload.report_type,
        agency_white_label=payload.agency_white_label,
        client_name=payload.client_name,
        pdf_path=pdf_path,
        payload=snapshot_payload,
    )
    db.add(report)
    record_audit(db, action="report.created", resource_type="report", resource_id=report.id, workspace_id=ws.id, user_id=current_user.id)
    db.commit()
    db.refresh(report)
    return (
        db.query(Report)
        .options(selectinload(Report.shares))
        .filter(Report.id == report.id)
        .first()
    )


@router.get("/reports/{report_id}/download")
def download_report_pdf(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    require_workspace_member(report.workspace_id, current_user, db)
    if not report.pdf_path or not Path(report.pdf_path).exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PDF file unavailable.")
    return FileResponse(
        path=report.pdf_path,
        media_type="application/pdf",
        filename=f"{report.title.lower().replace(' ', '_')[:40]}.pdf",
    )


@router.post("/reports/{report_id}/share", response_model=ReportShareOut, status_code=status.HTTP_201_CREATED)
def share_report(
    report_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    require_workspace_member(report.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})

    share = ReportShare(report_id=report.id, share_token=secrets.token_urlsafe(24))
    db.add(share)
    record_audit(db, action="report.shared", resource_type="report", resource_id=report.id, workspace_id=report.workspace_id, user_id=current_user.id)
    db.commit()
    db.refresh(share)
    return share


@router.delete("/reports/{report_id}/shares/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_report_share(
    report_id: str,
    share_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = db.query(Report).filter(Report.id == report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    require_workspace_member(report.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})

    share = db.query(ReportShare).filter(ReportShare.id == share_id, ReportShare.report_id == report.id).first()
    if not share:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share link not found.")
    share.is_revoked = True
    record_audit(db, action="report.share_revoked", resource_type="report_share", resource_id=share.id, workspace_id=report.workspace_id, user_id=current_user.id)
    db.commit()


@router.get("/public/reports/{share_token}")
def view_public_shared_report(share_token: str, db: Session = Depends(get_db)):
    """Public read-only view for shared reports — never exposes private workspace IDs or members."""
    share = (
        db.query(ReportShare)
        .filter(ReportShare.share_token == share_token, ReportShare.is_revoked.is_(False))
        .first()
    )
    if not share:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared report link is invalid or revoked.")
    report = db.query(Report).filter(Report.id == share.report_id).first()
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    return {
        "title": report.title,
        "client_name": report.client_name,
        "agency_white_label": report.agency_white_label,
        "created_at": report.created_at,
        "data": report.payload,
    }

"""Creative Autopsy analysis jobs, findings, retries, and Creative Battle comparisons."""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, record_audit, require_workspace_member
from app.core.config import get_settings
from app.core.database import get_db
from app.models.entities import Analysis, Creative, User
from app.schemas.schemas import AnalysisCreate, AnalysisOut, ComparisonRequest, FindingOut
from app.services.billing_service import get_or_create_subscription
from app.services.studio_service import compare_analyses
from app.workers.celery_app import execute_analysis_job, run_analysis_task

router = APIRouter(tags=["Analyses & Creative Battle"])


@router.get("/analyses", response_model=list[AnalysisOut])
def list_analyses(
    workspace_id: str = Query(...),
    creative_id: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    q = (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.findings))
        .filter(Analysis.workspace_id == workspace_id)
    )
    if creative_id:
        q = q.filter(Analysis.creative_id == creative_id)
    return q.order_by(Analysis.created_at.desc()).all()


@router.post("/analyses", response_model=AnalysisOut, status_code=status.HTTP_201_CREATED)
def create_analysis(
    payload: AnalysisCreate,
    background_tasks: BackgroundTasks,
    sync: bool = Query(default=True, description="Run immediately for fast feedback when Celery is disabled"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    creative = (
        db.query(Creative)
        .filter(Creative.id == payload.creative_id, Creative.workspace_id == payload.workspace_id)
        .first()
    )
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creative not found in workspace.")

    sub = get_or_create_subscription(db, payload.workspace_id)
    if sub.analyses_used_this_period >= sub.monthly_analysis_limit:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Monthly analysis limit ({sub.monthly_analysis_limit}) reached. Upgrade your plan in Billing.",
        )

    analysis = Analysis(
        workspace_id=payload.workspace_id,
        creative_id=creative.id,
        status="queued",
    )
    db.add(analysis)
    sub.analyses_used_this_period += 1
    record_audit(
        db,
        action="analysis.created",
        resource_type="analysis",
        resource_id=analysis.id,
        workspace_id=payload.workspace_id,
        user_id=current_user.id,
    )
    db.commit()
    db.refresh(analysis)

    settings = get_settings()
    if settings.USE_CELERY:
        run_analysis_task.delay(analysis.id)
    elif sync:
        execute_analysis_job(analysis.id, db=db)
    else:
        background_tasks.add_task(execute_analysis_job, analysis.id)

    return (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.findings))
        .filter(Analysis.id == analysis.id)
        .first()
    )


@router.get("/analyses/{analysis_id}", response_model=AnalysisOut)
def get_analysis(
    analysis_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.findings))
        .filter(Analysis.id == analysis_id)
        .first()
    )
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")
    require_workspace_member(analysis.workspace_id, current_user, db)
    return analysis


@router.get("/analyses/{analysis_id}/status")
def get_analysis_status(
    analysis_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")
    require_workspace_member(analysis.workspace_id, current_user, db)
    return {
        "id": analysis.id,
        "status": analysis.status,
        "overall_score": analysis.overall_score,
        "grade": analysis.grade,
        "error_message": analysis.error_message,
    }


@router.get("/analyses/{analysis_id}/findings", response_model=list[FindingOut])
def get_analysis_findings(
    analysis_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = (
        db.query(Analysis)
        .options(selectinload(Analysis.findings))
        .filter(Analysis.id == analysis_id)
        .first()
    )
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")
    require_workspace_member(analysis.workspace_id, current_user, db)
    return analysis.findings


@router.post("/analyses/{analysis_id}/retry", response_model=AnalysisOut)
def retry_analysis(
    analysis_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")
    require_workspace_member(analysis.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    analysis.status = "queued"
    db.commit()
    execute_analysis_job(analysis.id, db=db)
    return (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.findings))
        .filter(Analysis.id == analysis.id)
        .first()
    )


@router.post("/analyses/{analysis_id}/cancel")
def cancel_analysis(
    analysis_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")
    require_workspace_member(analysis.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    analysis.status = "cancelled"
    db.commit()
    return {"id": analysis.id, "status": analysis.status}


@router.post("/comparisons")
def creative_battle(
    payload: ComparisonRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(payload.workspace_id, current_user, db)
    a = (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.creative))
        .filter(Analysis.id == payload.analysis_a_id, Analysis.workspace_id == payload.workspace_id)
        .first()
    )
    b = (
        db.query(Analysis)
        .options(selectinload(Analysis.scores), selectinload(Analysis.creative))
        .filter(Analysis.id == payload.analysis_b_id, Analysis.workspace_id == payload.workspace_id)
        .first()
    )
    if not a or not b:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Both analyses must exist in this workspace.")
    return compare_analyses(a.creative, a, b.creative, b)

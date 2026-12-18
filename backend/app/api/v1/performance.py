"""Performance CSV imports, real metric analytics, and A/B Experiment Lab endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_workspace_member
from app.core.database import get_db
from app.models.entities import (
    Experiment,
    ExperimentVariant,
    PerformanceImport,
    PerformanceRecord,
    User,
)
from app.schemas.schemas import ExperimentCreate, ExperimentOut, ExperimentVariantCreate
from app.services.performance_service import evaluate_ab_significance, parse_performance_csv

router = APIRouter(tags=["Performance & Experiments"])


@router.post("/performance/imports", status_code=status.HTTP_201_CREATED)
async def import_performance_csv(
    workspace_id: str = Form(...),
    source_name: str = Form("CSV Upload"),
    currency: str = Form("USD"),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    raw_bytes = await file.read()
    try:
        csv_text = raw_bytes.decode("utf-8-sig")
        parsed_rows = parse_performance_csv(csv_text)
    except (UnicodeDecodeError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    batch = PerformanceImport(
        workspace_id=workspace_id,
        source_name=source_name.strip() or (file.filename or "CSV Upload"),
        currency=currency.upper(),
        row_count=len(parsed_rows),
    )
    db.add(batch)
    db.flush()

    for r in parsed_rows:
        db.add(PerformanceRecord(workspace_id=workspace_id, import_id=batch.id, **r))

    db.commit()
    db.refresh(batch)
    return {"id": batch.id, "source_name": batch.source_name, "currency": batch.currency, "row_count": batch.row_count}


@router.get("/performance/imports")
def list_performance_imports(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    rows = (
        db.query(PerformanceImport)
        .filter(PerformanceImport.workspace_id == workspace_id)
        .order_by(PerformanceImport.created_at.desc())
        .all()
    )
    return [
        {
            "id": r.id,
            "source_name": r.source_name,
            "currency": r.currency,
            "row_count": r.row_count,
            "is_sample": r.is_sample,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.get("/performance/records")
def list_performance_records(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    rows = (
        db.query(PerformanceRecord)
        .filter(PerformanceRecord.workspace_id == workspace_id)
        .order_by(PerformanceRecord.created_at.desc())
        .limit(200)
        .all()
    )
    return [
        {
            "id": r.id,
            "creative_label": r.creative_label,
            "platform": r.platform,
            "date_label": r.date_label,
            "impressions": r.impressions,
            "clicks": r.clicks,
            "conversions": r.conversions,
            "spend": r.spend,
            "revenue": r.revenue,
            "ctr": r.ctr,
            "cpc": r.cpc,
            "cpm": r.cpm,
            "cvr": r.cvr,
            "roas": r.roas,
        }
        for r in rows
    ]


@router.get("/performance/summary")
def performance_summary(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    rows = db.query(PerformanceRecord).filter(PerformanceRecord.workspace_id == workspace_id).all()
    if not rows:
        return {
            "has_data": False,
            "message": "No performance data imported yet. Upload a campaign CSV to see real CTR, CPC, CPM, CVR, and ROAS.",
            "totals": None,
        }

    total_imp = sum(r.impressions for r in rows)
    total_clicks = sum(r.clicks for r in rows)
    total_conv = sum(r.conversions for r in rows)
    total_spend = round(sum(r.spend for r in rows), 2)
    total_rev = round(sum(r.revenue for r in rows), 2)

    return {
        "has_data": True,
        "record_count": len(rows),
        "totals": {
            "impressions": total_imp,
            "clicks": total_clicks,
            "conversions": total_conv,
            "spend": total_spend,
            "revenue": total_rev,
            "ctr": round((total_clicks / total_imp) * 100.0, 3) if total_imp else 0.0,
            "cpc": round(total_spend / total_clicks, 3) if total_clicks else 0.0,
            "cpm": round((total_spend / total_imp) * 1000.0, 3) if total_imp else 0.0,
            "cvr": round((total_conv / total_clicks) * 100.0, 3) if total_clicks else 0.0,
            "roas": round(total_rev / total_spend, 3) if total_spend else 0.0,
        },
    }


# --- A/B Experiments ---
@router.get("/experiments", response_model=list[ExperimentOut])
def list_experiments(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    return (
        db.query(Experiment)
        .options(selectinload(Experiment.variants))
        .filter(Experiment.workspace_id == workspace_id)
        .order_by(Experiment.created_at.desc())
        .all()
    )


@router.post("/experiments", response_model=ExperimentOut, status_code=status.HTTP_201_CREATED)
def create_experiment(
    payload: ExperimentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    exp = Experiment(
        workspace_id=payload.workspace_id,
        name=payload.name.strip(),
        hypothesis=payload.hypothesis.strip(),
        primary_metric=payload.primary_metric.lower(),
        status="running",
    )
    db.add(exp)
    db.commit()
    db.refresh(exp)
    return (
        db.query(Experiment)
        .options(selectinload(Experiment.variants))
        .filter(Experiment.id == exp.id)
        .first()
    )


@router.post("/experiments/{experiment_id}/variants", response_model=ExperimentOut, status_code=status.HTTP_201_CREATED)
def add_experiment_variant(
    experiment_id: str,
    payload: ExperimentVariantCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    exp = (
        db.query(Experiment)
        .options(selectinload(Experiment.variants))
        .filter(Experiment.id == experiment_id)
        .first()
    )
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experiment not found.")
    require_workspace_member(exp.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})

    variant = ExperimentVariant(experiment_id=exp.id, **payload.model_dump())
    db.add(variant)
    db.commit()

    # Auto-evaluate significance when >= 2 variants exist
    db.refresh(exp)
    variants = db.query(ExperimentVariant).filter(ExperimentVariant.experiment_id == exp.id).all()
    if len(variants) >= 2:
        v0, v1 = variants[0], variants[1]
        metric_a = v0.clicks if exp.primary_metric == "ctr" else v0.conversions
        metric_b = v1.clicks if exp.primary_metric == "ctr" else v1.conversions
        sig = evaluate_ab_significance(v0.impressions, metric_a, v1.impressions, metric_b)
        exp.statistical_note = sig["note"]
        if sig["is_significant"]:
            rate_a = metric_a / max(v0.impressions, 1)
            rate_b = metric_b / max(v1.impressions, 1)
            exp.winner_variant_id = v1.id if rate_b > rate_a else v0.id
            exp.status = "completed"
        db.commit()

    return (
        db.query(Experiment)
        .options(selectinload(Experiment.variants))
        .filter(Experiment.id == exp.id)
        .first()
    )

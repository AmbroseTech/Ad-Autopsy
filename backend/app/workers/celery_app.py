"""Celery worker & background analysis execution pipeline."""

from __future__ import annotations

from datetime import datetime, timezone

from celery import Celery
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.models.entities import Analysis, AnalysisScore, Creative, Finding
from app.services.autopsy_engine import run_deterministic_autopsy

settings = get_settings()

celery_app = Celery(
    "adautopsy",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
)


def execute_analysis_job(analysis_id: str, db: Session | None = None) -> None:
    """Execute creative autopsy job, persisting scores and evidence-backed findings."""
    owns_session = db is None
    session = db or SessionLocal()
    try:
        analysis = session.query(Analysis).filter(Analysis.id == analysis_id).first()
        if not analysis or analysis.status == "cancelled":
            return

        creative = session.query(Creative).filter(Creative.id == analysis.creative_id).first()
        if not creative:
            analysis.status = "failed"
            analysis.error_message = "Associated creative not found."
            session.commit()
            return

        analysis.status = "processing"
        session.commit()

        result = run_deterministic_autopsy(creative)

        # Clear any previous scores/findings on retry
        session.query(AnalysisScore).filter(AnalysisScore.analysis_id == analysis.id).delete()
        session.query(Finding).filter(Finding.analysis_id == analysis.id).delete()

        for sc in result["scores"]:
            session.add(
                AnalysisScore(
                    analysis_id=analysis.id,
                    dimension=sc.dimension,
                    label=sc.label,
                    score=sc.score,
                    confidence=sc.confidence,
                    rationale=sc.rationale,
                )
            )

        for f in result["findings"]:
            session.add(
                Finding(
                    analysis_id=analysis.id,
                    title=f.title,
                    dimension=f.dimension,
                    severity=f.severity,
                    category=f.category,
                    confidence=f.confidence,
                    observation=f.observation,
                    location=f.location,
                    why_it_matters=f.why_it_matters,
                    recommendation=f.recommendation,
                    metric_to_measure=f.metric_to_measure,
                    timestamp_seconds=f.timestamp_seconds,
                )
            )

        analysis.overall_score = result["overall_score"]
        analysis.grade = result["grade"]
        analysis.confidence = result["confidence"]
        analysis.summary = result["summary"]
        analysis.timeline_events = result["timeline_events"]
        analysis.engine_version = result["engine_version"]
        analysis.ai_enriched = result["ai_enriched"]
        analysis.data_notice = result["data_notice"]
        analysis.status = "completed"
        analysis.error_message = None
        analysis.completed_at = datetime.now(timezone.utc)
        session.commit()
    except Exception as exc:
        session.rollback()
        analysis = session.query(Analysis).filter(Analysis.id == analysis_id).first()
        if analysis:
            analysis.status = "failed"
            analysis.error_message = str(exc)
            session.commit()
    finally:
        if owns_session:
            session.close()


@celery_app.task(name="adautopsy.run_analysis")
def run_analysis_task(analysis_id: str) -> str:
    execute_analysis_job(analysis_id)
    return analysis_id

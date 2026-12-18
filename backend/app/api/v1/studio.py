"""AI Improvement Studio, Hook Lab, AI Marketing Strategist, and Competitor Intelligence."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_workspace_member
from app.core.database import get_db
from app.core.ssrf import SSRFError, validate_external_url
from app.models.entities import (
    Analysis,
    Competitor,
    CompetitorCreative,
    Creative,
    Experiment,
    ExperimentVariant,
    GeneratedVariation,
    HookItem,
    User,
)
from app.schemas.schemas import (
    AssistantChatRequest,
    CompetitorCreate,
    CompetitorCreativeCreate,
    ExperimentOut,
    HookGenerateRequest,
    HookOut,
    VariationGenerateRequest,
    VariationOut,
)
from app.services.studio_service import (
    answer_strategist_question,
    generate_creative_variations,
    generate_hooks,
)

router = APIRouter(tags=["AI Studio, Hook Lab & Competitors"])


@router.post("/creatives/{creative_id}/variations", response_model=list[VariationOut], status_code=status.HTTP_201_CREATED)
def create_variations(
    creative_id: str,
    payload: VariationGenerateRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    creative = db.query(Creative).filter(Creative.id == creative_id).first()
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creative not found.")
    require_workspace_member(creative.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})

    angles = payload.angles if payload else None
    generated = generate_creative_variations(creative, requested_angles=angles)
    created: list[GeneratedVariation] = []
    for item in generated:
        row = GeneratedVariation(
            workspace_id=creative.workspace_id,
            creative_id=creative.id,
            **item,
        )
        db.add(row)
        created.append(row)
    db.commit()
    for row in created:
        db.refresh(row)
    return created


@router.get("/creatives/{creative_id}/variations", response_model=list[VariationOut])
def list_variations(
    creative_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    creative = db.query(Creative).filter(Creative.id == creative_id).first()
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Creative not found.")
    require_workspace_member(creative.workspace_id, current_user, db)
    return (
        db.query(GeneratedVariation)
        .filter(GeneratedVariation.creative_id == creative.id)
        .order_by(GeneratedVariation.created_at.desc())
        .all()
    )


@router.patch("/variations/{variation_id}/save", response_model=VariationOut)
def toggle_save_variation(
    variation_id: str,
    saved: bool = Query(default=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    var = db.query(GeneratedVariation).filter(GeneratedVariation.id == variation_id).first()
    if not var:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variation not found.")
    require_workspace_member(var.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    var.is_saved = saved
    db.commit()
    db.refresh(var)
    return var


@router.post("/variations/{variation_id}/promote-experiment", response_model=ExperimentOut, status_code=status.HTTP_201_CREATED)
def promote_variation_to_experiment(
    variation_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Promote an AI Improvement Studio variation directly into a live A/B Experiment (Control vs Challenger)."""
    var = db.query(GeneratedVariation).filter(GeneratedVariation.id == variation_id).first()
    if not var:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variation not found.")
    require_workspace_member(var.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})

    creative = db.query(Creative).filter(Creative.id == var.creative_id).first()
    if not creative:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Original creative not found.")

    var.is_saved = True
    exp = Experiment(
        workspace_id=var.workspace_id,
        name=f"Headline Test: {var.angle.replace('_', ' ').title()} vs Control ({creative.title[:36]})",
        hypothesis=var.difference_explanation or f"Testing {var.angle} angle against current control creative to lift CTR.",
        primary_metric="ctr",
        status="draft",
        statistical_note="Awaiting live campaign results. Enter real impressions and clicks for both variants to evaluate significance.",
    )
    db.add(exp)
    db.flush()

    db.add_all(
        [
            ExperimentVariant(
                experiment_id=exp.id,
                creative_id=creative.id,
                name="Control — Original Creative",
                headline=creative.headline or creative.title,
                impressions=0,
                clicks=0,
                conversions=0,
                spend=0.0,
            ),
            ExperimentVariant(
                experiment_id=exp.id,
                creative_id=creative.id,
                name=f"Challenger — {var.angle.replace('_', ' ').title()} Angle",
                headline=var.headline,
                impressions=0,
                clicks=0,
                conversions=0,
                spend=0.0,
            ),
        ]
    )
    db.commit()
    return (
        db.query(Experiment)
        .options(selectinload(Experiment.variants))
        .filter(Experiment.id == exp.id)
        .first()
    )


# --- Hook Lab ---
@router.post("/hooks/generate", response_model=list[HookOut], status_code=status.HTTP_201_CREATED)
def generate_hooks_endpoint(
    payload: HookGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(payload.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    items = generate_hooks(payload.product_name, payload.audience, payload.platform, count=payload.count)
    created: list[HookItem] = []
    for it in items:
        row = HookItem(workspace_id=payload.workspace_id, **it)
        db.add(row)
        created.append(row)
    db.commit()
    for row in created:
        db.refresh(row)
    return created


@router.get("/hooks", response_model=list[HookOut])
def list_hooks(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    return (
        db.query(HookItem)
        .filter(HookItem.workspace_id == workspace_id)
        .order_by(HookItem.created_at.desc())
        .all()
    )


# --- AI Marketing Strategist ---
@router.post("/assistant/chat")
def assistant_chat(
    payload: AssistantChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(payload.workspace_id, current_user, db)
    total_creatives = db.query(Creative).filter(Creative.workspace_id == payload.workspace_id).count()
    completed = (
        db.query(Analysis)
        .options(selectinload(Analysis.scores))
        .filter(Analysis.workspace_id == payload.workspace_id, Analysis.status == "completed")
        .all()
    )
    avg_score = (
        round(sum(a.overall_score for a in completed if a.overall_score is not None) / len(completed), 1)
        if completed
        else None
    )
    dim_totals: dict[str, list[float]] = {}
    for a in completed:
        for s in a.scores:
            dim_totals.setdefault(s.label, []).append(s.score)
    weakest_dim = (
        min(dim_totals.items(), key=lambda kv: sum(kv[1]) / len(kv[1]))[0]
        if dim_totals
        else "Hook Strength"
    )
    return answer_strategist_question(
        payload.question,
        {
            "total_creatives": total_creatives,
            "completed_analyses": len(completed),
            "avg_score": avg_score,
            "weakest_dimension": weakest_dim,
        },
    )


# --- Competitor Intelligence ---
@router.get("/competitors")
def list_competitors(
    workspace_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_workspace_member(workspace_id, current_user, db)
    comps = (
        db.query(Competitor)
        .options(selectinload(Competitor.creatives))
        .filter(Competitor.workspace_id == workspace_id)
        .order_by(Competitor.created_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "name": c.name,
            "website_url": c.website_url,
            "positioning_notes": c.positioning_notes,
            "creatives": [
                {
                    "id": cc.id,
                    "platform": cc.platform,
                    "headline": cc.headline,
                    "hook_pattern": cc.hook_pattern,
                    "cta_text": cc.cta_text,
                    "notes": cc.notes,
                }
                for cc in c.creatives
            ],
        }
        for c in comps
    ]


@router.post("/competitors", status_code=status.HTTP_201_CREATED)
def create_competitor(
    payload: CompetitorCreate,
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
    comp = Competitor(
        workspace_id=payload.workspace_id,
        name=payload.name.strip(),
        website_url=validated_url,
        positioning_notes=payload.positioning_notes,
    )
    db.add(comp)
    db.commit()
    db.refresh(comp)
    return {"id": comp.id, "name": comp.name, "website_url": comp.website_url, "positioning_notes": comp.positioning_notes, "creatives": []}


@router.post("/competitors/{competitor_id}/creatives", status_code=status.HTTP_201_CREATED)
def add_competitor_creative(
    competitor_id: str,
    payload: CompetitorCreativeCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comp = db.query(Competitor).filter(Competitor.id == competitor_id).first()
    if not comp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Competitor not found.")
    require_workspace_member(comp.workspace_id, current_user, db, allowed_roles={"owner", "admin", "editor"})
    cc = CompetitorCreative(competitor_id=comp.id, **payload.model_dump())
    db.add(cc)
    db.commit()
    db.refresh(cc)
    return {"id": cc.id, "platform": cc.platform, "headline": cc.headline, "hook_pattern": cc.hook_pattern, "cta_text": cc.cta_text}

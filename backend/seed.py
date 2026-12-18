"""Seed realistic sample data (with original Pillow-generated sample ad creatives) for local demo."""

from __future__ import annotations

import secrets
import shutil
import subprocess
import uuid
from pathlib import Path

from PIL import Image, ImageDraw

from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.entities import (
    Analysis,
    Brand,
    Competitor,
    CompetitorCreative,
    Creative,
    Experiment,
    ExperimentVariant,
    GeneratedVariation,
    PerformanceImport,
    PerformanceRecord,
    Report,
    ReportShare,
    Subscription,
    User,
    Workspace,
    WorkspaceMember,
)
from app.services.billing_service import PLANS
from app.services.media_processor import extract_image_metadata, extract_video_metadata
from app.services.performance_service import evaluate_ab_significance, parse_performance_csv
from app.services.report_service import generate_autopsy_pdf
from app.services.studio_service import generate_creative_variations
from app.workers.celery_app import execute_analysis_job


def _create_sample_ad_image(
    filename: str,
    bg_color: tuple[int, int, int],
    accent_color: tuple[int, int, int],
    headline: str,
    subtext: str,
    cta: str,
    size: tuple[int, int] = (1080, 1080),
) -> str:
    settings = get_settings()
    settings.ensure_directories()
    out_path = Path(settings.UPLOAD_DIR) / filename
    img = Image.new("RGB", size, bg_color)
    draw = ImageDraw.Draw(img)

    w, h = size
    # Top accent bar
    draw.rectangle([0, 0, w, max(8, h // 45)], fill=accent_color)
    # Visual card in center
    pad_x = max(16, int(w * 0.08))
    top_y = max(24, int(h * 0.13))
    bot_y = max(top_y + 40, int(h * 0.78))
    draw.rounded_rectangle([pad_x, top_y, w - pad_x, bot_y], radius=max(8, w // 36), fill=(248, 250, 252))
    # Accent badge
    draw.rounded_rectangle(
        [pad_x + 16, top_y + 16, min(w - pad_x - 16, pad_x + int(w * 0.36)), top_y + max(34, int(h * 0.06))],
        radius=10,
        fill=accent_color,
    )
    draw.text((pad_x + 28, top_y + 22), "SAMPLE AD CREATIVE", fill=(255, 255, 255))
    # Headline & subtext blocks
    draw.text((pad_x + 16, top_y + int(h * 0.12)), headline[:48], fill=(15, 23, 42))
    draw.text((pad_x + 16, top_y + int(h * 0.20)), subtext[:64], fill=(71, 85, 105))
    # Geometric product illustration
    box_top = top_y + int(h * 0.28)
    box_bot = max(box_top + 24, bot_y - 24)
    draw.rounded_rectangle([pad_x + 16, box_top, w - pad_x - 16, box_bot], radius=12, fill=(226, 232, 240))
    r = max(14, min(w, box_bot - box_top) // 3)
    cx, cy = w // 2, (box_top + box_bot) // 2
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=accent_color)
    # CTA button
    cta_top = min(h - 36, bot_y + 16)
    cta_bot = min(h - 12, cta_top + max(28, int(h * 0.08)))
    draw.rounded_rectangle([pad_x, cta_top, min(w - pad_x, pad_x + int(w * 0.42)), cta_bot], radius=12, fill=accent_color)
    draw.text((pad_x + 20, cta_top + 8), cta.upper(), fill=(255, 255, 255))

    img.save(out_path, format="PNG")
    return str(out_path)


def _create_sample_ad_video(filename: str) -> tuple[str | None, dict, str | None]:
    """Generate a real playable 18s vertical MP4 sample ad creative using ffmpeg when available."""
    settings = get_settings()
    settings.ensure_directories()
    out_path = Path(settings.UPLOAD_DIR) / filename
    ffmpeg_bin = shutil.which("ffmpeg")
    if ffmpeg_bin:
        try:
            subprocess.run(
                [
                    ffmpeg_bin,
                    "-y",
                    "-f",
                    "lavfi",
                    "-i",
                    "testsrc2=size=720x1280:rate=24:duration=18",
                    "-f",
                    "lavfi",
                    "-i",
                    "sine=frequency=440:duration=18",
                    "-c:v",
                    "libx264",
                    "-pix_fmt",
                    "yuv420p",
                    "-preset",
                    "ultrafast",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "64k",
                    "-shortest",
                    str(out_path),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=30,
            )
            meta, thumb = extract_video_metadata(str(out_path))
            return str(out_path), meta, thumb
        except Exception:
            pass
    # Fallback metadata if ffmpeg is unavailable in minimal environments
    return None, {"duration_seconds": 18.0, "width": 720, "height": 1280, "has_audio": True}, None


def seed() -> dict[str, str]:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        demo_email = "demo@adautopsy.io"
        existing_user = db.query(User).filter(User.email == demo_email).first()
        if existing_user:
            membership = db.query(WorkspaceMember).filter(WorkspaceMember.user_id == existing_user.id).first()
            first_analysis = (
                db.query(Analysis)
                .filter(Analysis.workspace_id == membership.workspace_id)
                .order_by(Analysis.created_at.desc())
                .first()
                if membership
                else None
            )
            return {
                "email": demo_email,
                "workspace_id": membership.workspace_id if membership else "",
                "analysis_id": first_analysis.id if first_analysis else "",
            }

        user = User(
            email=demo_email,
            full_name="Maya Chen",
            password_hash=hash_password("DemoPass123!"),
            is_verified=True,
        )
        db.add(user)
        db.flush()

        ws = Workspace(
            name="Northstar Growth Studio (Sample)",
            slug=f"northstar-sample-{uuid.uuid4().hex[:6]}",
            workspace_type="agency",
            currency="USD",
            agency_brand_name="Northstar Creative Intelligence",
            agency_primary_color="#4F46E5",
            is_sample=True,
        )
        db.add(ws)
        db.flush()

        db.add(WorkspaceMember(workspace_id=ws.id, user_id=user.id, role="owner"))
        db.add(
            Subscription(
                workspace_id=ws.id,
                plan_code="pro",
                status="active",
                monthly_analysis_limit=PLANS["pro"]["monthly_analysis_limit"],
                analyses_used_this_period=3,
            )
        )

        brand = Brand(
            workspace_id=ws.id,
            name="Kinetix Sleep Co.",
            industry="D2C Wellness",
            website_url="https://example.com",
            target_audience="Remote professionals aged 26-44 struggling with late-night screen fatigue",
            brand_voice="Evidence-driven, crisp, calm authority",
            primary_color="#4F46E5",
            value_proposition="Fall asleep 28 minutes faster with zero melatonin grogginess.",
        )
        db.add(brand)
        db.flush()

        sample_specs = [
            {
                "filename": "sample_sleep_meta_strong.png",
                "bg": (15, 23, 42),
                "accent": (79, 70, 229),
                "size": (1080, 1080),
                "title": "Kinetix Sleep — 28-Min Faster Rest (Meta 1:1)",
                "platform": "meta",
                "headline": "Why 14,200 remote workers ditched melatonin in 2026",
                "primary_text": "Fall asleep 28 minutes faster without morning fog. Backed by 4.9-star verified reviews and a 60-day money-back guarantee.",
                "cta": "Start 60-Day Trial",
                "audience": "Remote professionals aged 26-44 with late-night screen fatigue",
            },
            {
                "filename": "sample_sleep_meta_weak.png",
                "bg": (220, 222, 226),
                "accent": (148, 163, 184),
                "size": (480, 320),
                "title": "Kinetix Generic Brand Awareness Banner (Needs Work)",
                "platform": "tiktok",
                "headline": "Introducing our brand new modern wellness solution designed for everyone looking for better nightly rest and comfort",
                "primary_text": "We believe sleep is very important and our team spent a long time crafting a thoughtful product.",
                "cta": "More Info",
                "audience": "",
            },
            {
                "filename": "sample_saas_linkedin.png",
                "bg": (17, 24, 39),
                "accent": (16, 185, 129),
                "size": (1200, 1200),
                "title": "MetricPulse SaaS — CFO Pipeline Audit (LinkedIn)",
                "platform": "linkedin",
                "headline": "Save 9 hours every week on board-ready SaaS reporting",
                "primary_text": "Automate cohort retention, burn multiple, and ARR waterfall decks in 3 minutes. Trusted by 600+ finance leaders.",
                "cta": "Book Live Demo",
                "audience": "Series A-C SaaS CFOs and VP Finance leaders",
            },
        ]

        created_analyses: list[Analysis] = []
        created_creatives: list[Creative] = []

        for spec in sample_specs:
            path = _create_sample_ad_image(
                filename=spec["filename"],
                bg_color=spec["bg"],
                accent_color=spec["accent"],
                headline=spec["headline"],
                subtext=spec["primary_text"],
                cta=spec["cta"],
                size=spec["size"],
            )
            meta, thumb = extract_image_metadata(path)
            creative = Creative(
                workspace_id=ws.id,
                brand_id=brand.id if "Kinetix" in spec["title"] else None,
                title=spec["title"],
                creative_type="image",
                platform=spec["platform"],
                objective="conversions",
                target_audience=spec["audience"] or None,
                headline=spec["headline"],
                primary_text=spec["primary_text"],
                cta_text=spec["cta"],
                landing_page_url="https://example.com/offer",
                file_path=path,
                thumbnail_path=thumb,
                mime_type="image/png",
                file_size_bytes=Path(path).stat().st_size,
                media_metadata=meta,
                tags=["sample", spec["platform"]],
                is_sample=True,
            )
            db.add(creative)
            db.flush()
            created_creatives.append(creative)

            analysis = Analysis(workspace_id=ws.id, creative_id=creative.id, status="queued")
            db.add(analysis)
            db.commit()
            execute_analysis_job(analysis.id, db=db)
            db.refresh(analysis)
            created_analyses.append(analysis)

        # Sample Video Creative (18s TikTok/Reels vertical video with timestamped autopsy)
        vid_path, vid_meta, vid_thumb = _create_sample_ad_video("sample_sleep_tiktok_video.mp4")
        video_creative = Creative(
            workspace_id=ws.id,
            brand_id=brand.id,
            title="Kinetix Night Reset — 18s UGC Hook Video (TikTok 9:16)",
            creative_type="video",
            platform="tiktok",
            objective="conversions",
            target_audience="Remote professionals aged 26-44 struggling with late-night screen fatigue",
            headline="Still wide awake at 2 AM after staring at screens all day?",
            primary_text="Watch how 14,200 remote workers unwind 28 minutes faster without melatonin grogginess. 60-day trial.",
            cta_text="Learn More",
            landing_page_url="https://example.com/video-offer",
            file_path=vid_path,
            thumbnail_path=vid_thumb,
            mime_type="video/mp4" if vid_path else None,
            file_size_bytes=Path(vid_path).stat().st_size if vid_path and Path(vid_path).exists() else 0,
            media_metadata=vid_meta,
            tags=["sample", "tiktok", "video"],
            is_sample=True,
        )
        db.add(video_creative)
        db.flush()
        created_creatives.append(video_creative)
        vid_analysis = Analysis(workspace_id=ws.id, creative_id=video_creative.id, status="queued")
        db.add(vid_analysis)
        db.commit()
        execute_analysis_job(vid_analysis.id, db=db)
        db.refresh(vid_analysis)
        created_analyses.append(vid_analysis)

        # Generate variations for the first creative
        for v in generate_creative_variations(created_creatives[0]):
            db.add(GeneratedVariation(workspace_id=ws.id, creative_id=created_creatives[0].id, **v))

        # Sample performance CSV import (clearly marked as sample)
        sample_csv = """creative_label,platform,date,impressions,clicks,conversions,spend,revenue
Kinetix Sleep — 28-Min Faster Rest (Meta 1:1),meta,2026-12-01,42000,1134,98,840.00,4704.00
Kinetix Generic Brand Awareness Banner (Needs Work),tiktok,2026-12-01,38500,269,11,690.00,528.00
MetricPulse SaaS — CFO Pipeline Audit (LinkedIn),linkedin,2026-12-02,19400,485,34,920.00,6800.00
Kinetix Night Reset — 18s UGC Hook Video (TikTok 9:16),tiktok,2026-12-03,56000,1456,112,960.00,5376.00
"""
        batch = PerformanceImport(
            workspace_id=ws.id,
            source_name="Sample Q4 Campaign CSV (Demo Data)",
            currency="USD",
            row_count=4,
            is_sample=True,
        )
        db.add(batch)
        db.flush()
        for row in parse_performance_csv(sample_csv):
            db.add(PerformanceRecord(workspace_id=ws.id, import_id=batch.id, **row))

        # Sample Experiment
        exp = Experiment(
            workspace_id=ws.id,
            name="Opening Hook Test: Quantified Proof vs Generic Brand Intro",
            hypothesis="Leading with '14,200 remote workers' and a 28-min benefit will lift CTR over a generic brand intro.",
            primary_metric="ctr",
            status="completed",
        )
        db.add(exp)
        db.flush()
        va = ExperimentVariant(
            experiment_id=exp.id,
            creative_id=created_creatives[1].id,
            name="Control — Generic Brand Banner",
            headline=created_creatives[1].headline,
            impressions=10000,
            clicks=110,
            conversions=8,
            spend=220.0,
        )
        vb = ExperimentVariant(
            experiment_id=exp.id,
            creative_id=created_creatives[0].id,
            name="Challenger — Quantified Proof Hook",
            headline=created_creatives[0].headline,
            impressions=10000,
            clicks=265,
            conversions=24,
            spend=220.0,
        )
        db.add_all([va, vb])
        db.flush()
        sig = evaluate_ab_significance(va.impressions, va.clicks, vb.impressions, vb.clicks)
        exp.statistical_note = sig["note"]
        exp.winner_variant_id = vb.id

        # Sample Competitor
        comp = Competitor(
            workspace_id=ws.id,
            name="RestWell Labs (Sample)",
            website_url="https://example.org",
            positioning_notes="Heavy reliance on influencer UGC hooks and 30-day bundle discounts.",
        )
        db.add(comp)
        db.flush()
        db.add(
            CompetitorCreative(
                competitor_id=comp.id,
                platform="meta",
                headline="Still waking up at 3 AM? Try this 2-minute wind-down.",
                hook_pattern="Pain-point question + time-bound promise",
                cta_text="Shop Starter Kit",
            )
        )

        # Sample PDF Report + public share link
        top_analysis = created_analyses[0]
        pdf_path = generate_autopsy_pdf(
            workspace=ws,
            creative=created_creatives[0],
            analysis=top_analysis,
            title="Executive Creative Autopsy — Kinetix Sleep Meta 1:1",
            agency_white_label=True,
            client_name="Kinetix Sleep Co.",
        )
        report = Report(
            workspace_id=ws.id,
            analysis_id=top_analysis.id,
            title="Executive Creative Autopsy — Kinetix Sleep Meta 1:1",
            report_type="agency_client",
            agency_white_label=True,
            client_name="Kinetix Sleep Co.",
            pdf_path=pdf_path,
            payload={
                "brand_header": ws.agency_brand_name,
                "creative_title": created_creatives[0].title,
                "platform": created_creatives[0].platform,
                "overall_score": top_analysis.overall_score,
                "grade": top_analysis.grade,
                "confidence": top_analysis.confidence,
                "summary": top_analysis.summary,
                "data_notice": top_analysis.data_notice,
                "scores": [
                    {"dimension": s.dimension, "label": s.label, "score": s.score, "confidence": s.confidence, "rationale": s.rationale}
                    for s in top_analysis.scores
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
                    for f in top_analysis.findings
                ],
            },
        )
        db.add(report)
        db.flush()
        db.add(ReportShare(report_id=report.id, share_token=secrets.token_urlsafe(16)))

        db.commit()
        return {
            "email": demo_email,
            "workspace_id": ws.id,
            "analysis_id": top_analysis.id,
        }
    finally:
        db.close()


if __name__ == "__main__":
    info = seed()
    print("Seed complete:", info)

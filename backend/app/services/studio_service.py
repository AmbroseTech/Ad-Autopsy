"""AI Creative Improvement Studio, Hook Lab, Creative Battle, and AI Marketing Strategist."""

from __future__ import annotations

from typing import Any

from app.models.entities import Analysis, Creative

ANGLES = [
    ("direct", "Direct", "Cuts straight to the offer and outcome with zero filler."),
    ("emotional", "Emotional", "Centers on the frustration of the status quo and relief of solving it."),
    ("educational", "Educational", "Teaches a counter-intuitive insight before introducing the product."),
    ("persuasive", "Persuasive", "Combines urgency, proof, and clear risk-reversal."),
    ("premium", "Premium", "Uses restrained, elevated positioning focused on craft and authority."),
    ("conversational", "Conversational", "Reads like a trusted peer sharing a genuine recommendation."),
    ("curiosity", "Curiosity-Driven", "Opens an information gap that compels the viewer to click."),
    ("benefit_focused", "Benefit-Focused", "Quantifies the exact before-and-after transformation."),
    ("trust_focused", "Trust-Focused", "Leads with social proof, guarantees, and transparent evidence."),
    ("concise", "Concise", "Strips copy to the sharpest possible mobile-first punch."),
]


def generate_creative_variations(creative: Creative, requested_angles: list[str] | None = None) -> list[dict[str, Any]]:
    """Generate structured, differentiated ad copy variations for testing."""
    product = creative.title or "your product"
    audience = creative.target_audience or "growth-focused teams"
    base_cta = creative.cta_text or "Start Free Trial"
    base_headline = creative.headline or f"Upgrade how you handle {product}"

    angle_map = {code: (label, desc) for code, label, desc in ANGLES}
    selected = requested_angles or ["direct", "benefit_focused", "curiosity", "trust_focused", "concise"]
    results: list[dict[str, Any]] = []

    for code in selected:
        if code not in angle_map:
            continue
        label, desc = angle_map[code]
        if code == "direct":
            hook = f"Stop guessing with {product}. Get measurable results faster."
            headline = f"{product}: Faster Results, Zero Fluff"
            primary = f"Built for {audience} who want clarity on day one. Replace slow manual workflows and see exactly what drives ROI."
            cta = base_cta
        elif code == "emotional":
            hook = f"Tired of pouring budget into {product} without knowing what actually works?"
            headline = "Finally Know Why Your Campaigns Win or Stall"
            primary = f"Every wasted week hurts momentum. Give {audience} clear evidence before the next dollar is spent."
            cta = "Fix It Today"
        elif code == "educational":
            hook = f"3 hidden mistakes {audience} make before launching {product}:"
            headline = "The 3-Step Framework Top Teams Use"
            primary = "1) Weak opening contrast. 2) Buried value proposition. 3) Generic CTA. Diagnose all three in under 60 seconds."
            cta = "See The Framework"
        elif code == "curiosity":
            hook = f"The one detail in '{base_headline[:40]}' quietly costing you clicks..."
            headline = "What Most Teams Miss in the First 3 Seconds"
            primary = f"We analyzed hundreds of creatives for {audience}. The biggest lever wasn't budget — it was opening clarity."
            cta = "Uncover Your Gaps"
        elif code == "trust_focused":
            hook = f"Evidence-backed results for {audience} — no black-box guesswork."
            headline = f"Trusted by {audience} Worldwide"
            primary = "Every recommendation links directly to observable evidence, with transparent confidence scores and zero fabricated metrics."
            cta = "Try Risk-Free"
        elif code == "benefit_focused":
            hook = "Cut wasted ad spend and ship stronger creatives in half the time."
            headline = f"2x Faster Creative Iteration for {audience}"
            primary = "Spot weak hooks, generate 5 testable alternatives, and track real A/B experiment winners in one workspace."
            cta = "Start Saving Now"
        elif code == "premium":
            hook = f"Precision creative intelligence, engineered for {audience}."
            headline = f"Elevate Every Campaign with {product}"
            primary = "Move beyond generic opinions. Pair deterministic media diagnostics with disciplined experimentation."
            cta = "Explore Platform"
        elif code == "conversational":
            hook = f"Honest question for {audience}: do you actually know why your last ad worked?"
            headline = "Let's Make Your Next Ad Your Best One"
            primary = "Upload your creative, see the exact weak spots in seconds, and walk away with ready-to-test variations."
            cta = "Give It a Try"
        elif code == "persuasive":
            hook = "Every impression on an untested creative is budget left on the table."
            headline = "Diagnose Before You Spend"
            primary = f"Top-performing {audience} audit every hook, visual, and CTA before scaling. Start in 60 seconds with zero setup."
            cta = "Run Your Audit"
        else:  # concise
            hook = "Upload ad. Spot leaks. Ship winners."
            headline = f"Better Ads for {audience}"
            primary = "Instant creative diagnostics, evidence-backed fixes, and measurable A/B tests."
            cta = base_cta

        results.append(
            {
                "angle": label,
                "hook": hook,
                "headline": headline,
                "primary_text": primary,
                "cta_text": cta,
                "difference_explanation": desc,
                "hypothesis": f"Testing a {label.lower()} framing against the control creative will improve thumbstop rate and qualified CTR for {audience}.",
            }
        )
    return results


def generate_hooks(product_name: str, audience: str, platform: str, count: int = 5) -> list[dict[str, str]]:
    """Generate platform-adapted opening hooks for Hook Lab."""
    templates = [
        (
            "Pattern Interrupt",
            f"Stop scrolling if you're {audience} still struggling with {product_name}.",
            "Open with a bold 3-word text card over high-contrast product close-up (0.0s - 2.5s).",
            "Directly names the ICP in the first 5 words to filter for high-intent viewers.",
        ),
        (
            "Quantified Outcome",
            f"How {audience} cut wasted effort in half using {product_name}.",
            "Split-screen before/after visual showing the old workflow vs the clean result.",
            "Concrete framing sets an immediate expectation of measurable ROI.",
        ),
        (
            "Mistake Callout",
            f"The #1 mistake {audience} make before trying {product_name}.",
            "Highlight the broken element with a subtle red callout ring in frame 1.",
            "Loss-aversion hooks consistently earn higher 3-second hold rates on social feeds.",
        ),
        (
            "Curiosity Gap",
            f"We tested 5 ways to improve {product_name} — only one actually moved the needle.",
            "Fast visual montage of 3 variants pausing on the winning frame.",
            "Creates an open loop that motivates viewers to read the primary copy or watch past 3 seconds.",
        ),
        (
            "Direct Proof",
            f"See what happens in the first 60 seconds with {product_name}.",
            "Real screen/product demonstration starting mid-action with zero logo intro.",
            "Eliminates slow brand intros and proves utility immediately.",
        ),
    ]
    return [
        {
            "product_name": product_name,
            "platform": platform,
            "angle": angle,
            "hook_text": hook,
            "opening_visual_direction": visual,
            "estimated_attention_rationale": rationale,
        }
        for angle, hook, visual, rationale in templates[: max(1, min(count, len(templates)))]
    ]


def compare_analyses(creative_a: Creative, analysis_a: Analysis, creative_b: Creative, analysis_b: Analysis) -> dict[str, Any]:
    """Evidence-based Creative Battle comparing two creatives across all 10 dimensions."""
    scores_a = {s.dimension: s for s in analysis_a.scores}
    scores_b = {s.dimension: s for s in analysis_b.scores}
    dimensions = sorted(set(scores_a.keys()) | set(scores_b.keys()))

    breakdown = []
    wins_a = 0
    wins_b = 0
    for dim in dimensions:
        sa = scores_a.get(dim)
        sb = scores_b.get(dim)
        val_a = sa.score if sa else 0.0
        val_b = sb.score if sb else 0.0
        label = (sa.label if sa else sb.label) if (sa or sb) else dim
        delta = round(val_a - val_b, 1)
        winner = "tie"
        if delta > 2.0:
            winner = "A"
            wins_a += 1
        elif delta < -2.0:
            winner = "B"
            wins_b += 1
        breakdown.append(
            {
                "dimension": dim,
                "label": label,
                "score_a": val_a,
                "score_b": val_b,
                "delta": delta,
                "winner": winner,
            }
        )

    overall_a = analysis_a.overall_score or 0.0
    overall_b = analysis_b.overall_score or 0.0
    predicted_leader = "A" if overall_a > overall_b + 1.5 else ("B" if overall_b > overall_a + 1.5 else "Tie")

    biggest_gap = max(breakdown, key=lambda r: abs(r["delta"])) if breakdown else None
    test_recommendation = (
        f"Run a controlled A/B split test isolating {biggest_gap['label']} "
        f"(delta: {abs(biggest_gap['delta']):.1f} pts) while holding audience and budget constant."
        if biggest_gap
        else "Run a 50/50 split test with equal budget and measure CTR and CPA."
    )

    return {
        "creative_a": {"id": creative_a.id, "title": creative_a.title, "overall_score": overall_a, "grade": analysis_a.grade},
        "creative_b": {"id": creative_b.id, "title": creative_b.title, "overall_score": overall_b, "grade": analysis_b.grade},
        "predicted_leader": predicted_leader,
        "dimension_wins": {"A": wins_a, "B": wins_b},
        "breakdown": breakdown,
        "recommended_test": test_recommendation,
        "evidence_note": "Comparison is based on deterministic creative diagnostics. Validate with a live A/B experiment to confirm real-world conversion lift.",
    }


def answer_strategist_question(question: str, context_summary: dict[str, Any]) -> dict[str, Any]:
    """Deterministic AI Marketing Strategist grounded in workspace data."""
    q_lower = question.lower()
    total_creatives = context_summary.get("total_creatives", 0)
    avg_score = context_summary.get("avg_score")
    weakest_dim = context_summary.get("weakest_dimension", "Hook Strength")

    if "hook" in q_lower:
        answer = (
            f"Across your {total_creatives} creative(s), start by testing 3 distinct opening angles "
            f"(Mistake Callout, Quantified Outcome, and Pattern Interrupt) in Hook Lab. "
            f"Keep headlines between 5-9 words and place the core product benefit in the first 3 seconds."
        )
    elif "cta" in q_lower or "convert" in q_lower or "roas" in q_lower:
        answer = (
            "Pair an explicit action-verb CTA (e.g., 'Start Free Audit') with one verifiable trust signal "
            "(customer count, rating, or guarantee) right above the button. Then import your real campaign CSV "
            "in Performance Analytics to track true CVR and ROAS without guesswork."
        )
    elif "test" in q_lower or "experiment" in q_lower or "a/b" in q_lower:
        answer = (
            f"Your highest-leverage experiment right now is targeting '{weakest_dim}'. "
            "Change only one variable per variant (headline OR visual contrast OR CTA), split traffic 50/50, "
            "and log impressions/clicks/conversions in the Experiment Lab for statistical significance checks."
        )
    else:
        score_text = f"Your workspace average Ad Health Score is {avg_score:.1f}/100." if avg_score is not None else "Run your first autopsy to establish a baseline Ad Health Score."
        answer = (
            f"{score_text} Focus first on improving '{weakest_dim}', generate 3-5 variations in the "
            "Improvement Studio, and validate the top challenger in an A/B experiment."
        )

    return {
        "answer": answer,
        "category": "optimization_hypothesis",
        "grounded_context": context_summary,
    }

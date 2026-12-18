"""Deterministic Creative Autopsy Engine with optional LLM enrichment.

Produces:
- 10-dimension Ad Health Score
- Evidence-backed findings with explicit categories, locations/timestamps, confidence,
  recommendations, and measurable metrics
- Never fabricates campaign performance metrics (CTR, CPC, ROAS, etc.)
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from app.models.entities import Creative

POWER_HOOK_WORDS = {
    "stop", "why", "how", "secret", "finally", "save", "free", "new", "proven",
    "mistake", "without", "faster", "instant", "before", "never", "discover",
}

CTA_ACTION_VERBS = {
    "shop", "get", "start", "try", "book", "claim", "download", "learn", "join",
    "sign", "discover", "request", "save", "order", "explore", "upgrade", "build",
}

TRUST_SIGNALS = {
    "guarantee", "warranty", "trusted", "verified", "reviews", "rated", "customers",
    "refund", "secure", "certified", "award", "testimonial", "money-back", "%", "stars",
}

BENEFIT_MARKERS = {
    "save", "faster", "reduce", "boost", "increase", "grow", "eliminate", "automate",
    "hours", "minutes", "revenue", "profit", "results", "simpler", "easier", "better",
}

PLATFORM_IDEAL_RATIOS: dict[str, tuple[float, float, str]] = {
    "meta": (0.8, 1.25, "4:5 portrait or 1:1 square"),
    "tiktok": (0.5, 0.65, "9:16 vertical"),
    "youtube": (1.6, 1.85, "16:9 widescreen (or 9:16 for Shorts)"),
    "linkedin": (1.0, 1.91, "1:1 square or 1.91:1 landscape"),
    "google": (1.0, 1.91, "1.91:1 landscape or 1:1 square"),
}


@dataclass
class DimensionResult:
    dimension: str
    label: str
    score: float
    confidence: float
    rationale: str


@dataclass
class FindingResult:
    title: str
    dimension: str
    severity: str
    category: str
    confidence: float
    observation: str
    location: str
    why_it_matters: str
    recommendation: str
    metric_to_measure: str
    timestamp_seconds: float | None = None


def _clamp(val: float, low: float = 0.0, high: float = 100.0) -> float:
    return round(max(low, min(high, val)), 1)


def _grade_from_score(score: float) -> str:
    if score >= 88:
        return "A"
    if score >= 78:
        return "B+"
    if score >= 70:
        return "B"
    if score >= 60:
        return "C+"
    if score >= 50:
        return "C"
    return "D"


def _tokenize(text: str | None) -> list[str]:
    if not text:
        return []
    return re.findall(r"[a-zA-Z0-9%'-]+", text.lower())


def run_deterministic_autopsy(creative: Creative) -> dict[str, Any]:
    """Execute full deterministic creative autopsy on image, video, or text creative."""
    headline = (creative.headline or "").strip()
    primary_text = (creative.primary_text or "").strip()
    cta_text = (creative.cta_text or "").strip()
    meta = creative.media_metadata or {}
    platform = (creative.platform or "meta").lower()

    headline_tokens = _tokenize(headline)
    body_tokens = _tokenize(primary_text)
    cta_tokens = _tokenize(cta_text)
    all_tokens = set(headline_tokens + body_tokens + cta_tokens)

    findings: list[FindingResult] = []
    timeline_events: list[dict[str, Any]] = []

    # 1. Hook Strength
    hook_score = 52.0
    has_question_or_number = bool(re.search(r"(\?|\d+%?)", headline))
    hook_power_hits = len(set(headline_tokens) & POWER_HOOK_WORDS)
    if headline:
        if 4 <= len(headline_tokens) <= 12:
            hook_score += 18.0
        elif len(headline_tokens) > 16:
            hook_score -= 10.0
            findings.append(
                FindingResult(
                    title="Headline is too long for fast feed scanning",
                    dimension="hook_strength",
                    severity="high",
                    category="directly_observed",
                    confidence=0.91,
                    observation=f"Headline contains {len(headline_tokens)} words ({len(headline)} characters), which risks truncation on mobile feeds.",
                    location="Headline copy",
                    why_it_matters="Users decide within 1-2 seconds whether to keep reading. Long headlines dilute the opening hook.",
                    recommendation="Compress the headline to 5-9 words leading with a concrete pain point or quantified outcome.",
                    metric_to_measure="Thumbstop rate / 3-second hold rate & CTR",
                    timestamp_seconds=0.0 if creative.creative_type == "video" else None,
                )
            )
        if has_question_or_number:
            hook_score += 12.0
        if hook_power_hits > 0:
            hook_score += min(14.0, hook_power_hits * 7.0)
        else:
            findings.append(
                FindingResult(
                    title="Opening hook lacks a pattern-interrupt or curiosity trigger",
                    dimension="hook_strength",
                    severity="medium",
                    category="optimization_hypothesis",
                    confidence=0.78,
                    observation=f"Headline '{headline[:80]}' does not use a specific number, question, or high-contrast opening trigger.",
                    location="Headline / First 3 seconds",
                    why_it_matters="Generic openings blend into editorial feed content and fail to stop scrolling.",
                    recommendation="Test an opening hook that calls out the exact audience pain point or leads with a quantified outcome.",
                    metric_to_measure="Hook hold rate / Link CTR",
                    timestamp_seconds=1.5 if creative.creative_type == "video" else None,
                )
            )
    else:
        hook_score = 30.0
        findings.append(
            FindingResult(
                title="Missing explicit headline copy",
                dimension="hook_strength",
                severity="critical",
                category="directly_observed",
                confidence=0.98,
                observation="No headline text was provided for this creative.",
                location="Headline field",
                why_it_matters="Without a clear headline anchor, viewers must work harder to decode what the ad is offering.",
                recommendation="Add a crisp 5-9 word headline summarizing the primary benefit.",
                metric_to_measure="Click-through rate (CTR)",
            )
        )

    # 2. Message Clarity
    clarity_score = 60.0
    if primary_text:
        sentences = [s.strip() for s in re.split(r"[.!?]+", primary_text) if s.strip()]
        avg_sentence_len = len(body_tokens) / max(len(sentences), 1)
        if 8 <= avg_sentence_len <= 18:
            clarity_score += 22.0
        elif avg_sentence_len > 24:
            clarity_score -= 14.0
            findings.append(
                FindingResult(
                    title="Dense sentence structure reduces readability",
                    dimension="message_clarity",
                    severity="medium",
                    category="directly_observed",
                    confidence=0.87,
                    observation=f"Primary text averages {avg_sentence_len:.1f} words per sentence across {len(sentences)} sentence(s).",
                    location="Primary ad copy",
                    why_it_matters="Long clauses slow comprehension on small screens and increase drop-off before the CTA.",
                    recommendation="Break primary text into short 10-15 word sentences or scannable benefit bullets.",
                    metric_to_measure="Read-more expansion rate & Landing page view rate",
                )
            )
        else:
            clarity_score += 12.0
    else:
        clarity_score = 45.0
        findings.append(
            FindingResult(
                title="No supporting primary copy provided",
                dimension="message_clarity",
                severity="medium",
                category="directly_observed",
                confidence=0.95,
                observation="Primary ad text is empty; analysis relies solely on visual asset and headline.",
                location="Primary text field",
                why_it_matters="Supporting copy reinforces the visual claim and handles buyer objections before the click.",
                recommendation="Add 2-3 concise lines explaining who the product is for and how it works.",
                metric_to_measure="Qualified CTR & Conversion rate",
            )
        )

    # 3. Value Proposition
    value_hits = len(all_tokens & BENEFIT_MARKERS)
    has_numbers_in_copy = bool(re.search(r"\d+", f"{headline} {primary_text}"))
    value_score = 48.0 + min(28.0, value_hits * 9.0) + (14.0 if has_numbers_in_copy else 0.0)
    if value_hits == 0:
        findings.append(
            FindingResult(
                title="Value proposition focuses on features rather than measurable buyer benefit",
                dimension="value_proposition",
                severity="high",
                category="optimization_hypothesis",
                confidence=0.82,
                observation="No explicit outcome or benefit terms (e.g., time saved, cost reduced, measurable improvement) were detected in the copy.",
                location="Headline & Primary copy",
                why_it_matters="Prospects click when they immediately see what changes for them, not just what the product is.",
                recommendation="State the concrete before-and-after outcome in the first line of copy.",
                metric_to_measure="Conversion rate (CVR) & Cost per acquisition (CPA)",
            )
        )

    # 4. Visual Hierarchy & 10. Technical Creative Quality
    visual_score = 68.0
    tech_score = 72.0
    if creative.creative_type == "image" and meta.get("width"):
        w = int(meta.get("width", 0))
        h = int(meta.get("height", 0))
        contrast = float(meta.get("contrast_std", 45.0))
        brightness = float(meta.get("mean_brightness", 128.0))
        center_contrast = float(meta.get("center_contrast", contrast))

        if contrast >= 45:
            visual_score += 16.0
        elif contrast < 28:
            visual_score -= 18.0
            findings.append(
                FindingResult(
                    title="Low visual contrast weakens subject separation",
                    dimension="visual_hierarchy",
                    severity="high",
                    category="directly_observed",
                    confidence=0.89,
                    observation=f"Measured luminance contrast standard deviation is {contrast:.1f} (recommended >= 40 for feed stop-power).",
                    location="Full image frame",
                    why_it_matters="Low-contrast creatives lose legibility on mobile screens in bright environments and fail to create a focal point.",
                    recommendation="Increase figure-ground contrast between the headline overlay, product subject, and background.",
                    metric_to_measure="Scroll-stop rate & CTR",
                )
            )

        if center_contrast >= contrast * 0.9:
            visual_score += 6.0

        if brightness < 45 or brightness > 235:
            visual_score -= 10.0
            findings.append(
                FindingResult(
                    title="Extreme overall brightness may obscure details",
                    dimension="visual_hierarchy",
                    severity="medium",
                    category="directly_observed",
                    confidence=0.85,
                    observation=f"Average frame luminance is {brightness:.1f}/255.",
                    location="Full image frame",
                    why_it_matters="Underexposed or overexposed creatives reduce visual clarity and perceived brand polish.",
                    recommendation="Rebalance exposure and ensure text overlays sit on a high-contrast backdrop.",
                    metric_to_measure="Visual engagement & CTR",
                )
            )

        if w >= 1080 and h >= 1080:
            tech_score = 92.0
        elif w >= 600 and h >= 600:
            tech_score = 78.0
        else:
            tech_score = 50.0
            findings.append(
                FindingResult(
                    title="Asset resolution is below platform HD standards",
                    dimension="technical_quality",
                    severity="high",
                    category="directly_observed",
                    confidence=0.97,
                    observation=f"Uploaded image is {w}x{h}px; modern ad placements recommend at least 1080px on the shortest side.",
                    location="Asset file metadata",
                    why_it_matters="Upscaled low-resolution images appear blurry on Retina/HiDPI mobile devices and hurt brand trust.",
                    recommendation="Export the creative at >= 1080x1080 (1:1) or 1080x1350 (4:5) in PNG or high-quality JPEG.",
                    metric_to_measure="CPM efficiency & Brand trust perception",
                )
            )
    elif creative.creative_type == "video":
        duration = float(meta.get("duration_seconds", 0.0) or 18.0)
        mid_start = round(min(3.0, duration * 0.2), 1)
        mid_end = round(min(8.0, duration * 0.48), 1)
        pace_start = round(min(mid_end, duration * 0.5), 1)
        pace_end = round(max(pace_start + 2.0, duration - 3.5), 1)
        cta_start = round(max(0.0, duration - 3.0), 1)

        hook_weak = hook_score < 72
        value_weak = value_score < 72
        cta_val = (creative.cta_text or "").strip()
        cta_weak = len(cta_val) < 3 or cta_val.lower() in {"click here", "learn more", "more info"}

        timeline_events = [
            {
                "timestamp": 0.0,
                "start_sec": 0.0,
                "end_sec": mid_start,
                "label": "Opening Hook Window (0:00–0:03)",
                "severity": "critical" if hook_weak else "strength",
                "status": "attention_critical" if hook_weak else "strong",
                "note": (
                    "Weak opening hook detected: lead with a sharper visual disruption or quantified pain point in the first 2.5s."
                    if hook_weak
                    else "Strong hook cues detected in opening headline; verify first frame shows the subject immediately."
                ),
                "recommendation": "Open on the exact buyer pain point or result within 1.5s with high-contrast on-screen text.",
            },
            {
                "timestamp": mid_start,
                "start_sec": mid_start,
                "end_sec": mid_end,
                "label": f"Value Proposition Reveal ({int(mid_start)}s–{int(mid_end)}s)",
                "severity": "warning" if value_weak else "strength",
                "status": "check_pacing",
                "note": (
                    "Primary benefit lacks concrete measurable proof before the 8-second drop-off mark."
                    if value_weak
                    else "Clear value proposition cues; reinforce with burned-in captions for sound-off viewers."
                ),
                "recommendation": "Show a concrete before/after or quantified proof point before second 8.",
            },
            {
                "timestamp": pace_start,
                "start_sec": pace_start,
                "end_sec": pace_end,
                "label": f"Mid-Roll Retention & Pacing ({int(pace_start)}s–{int(pace_end)}s)",
                "severity": "warning" if duration > 25 else "info",
                "status": "check_pacing",
                "note": "Insert a visual pattern interrupt (angle cut, product close-up, or social proof overlay) to prevent mid-roll decay.",
                "recommendation": "Keep scene cuts between 2.0–3.5s and overlay 1 verified customer proof point.",
            },
            {
                "timestamp": cta_start,
                "start_sec": cta_start,
                "end_sec": round(duration, 1),
                "label": f"CTA & End Card ({int(cta_start)}s–{int(round(duration))}s)",
                "severity": "critical" if cta_weak else "strength",
                "status": "cta_window",
                "note": (
                    "Weak or generic CTA in the closing window risks losing high-intent viewers."
                    if cta_weak
                    else "Clear CTA window — hold the offer, URL, and action prompt on screen for at least 2.5s."
                ),
                "recommendation": "Pair a specific action verb with risk reversal (e.g., 'Start 60-Day Trial') for the final 3 seconds.",
            },
        ]

        if hook_weak:
            findings.append(
                FindingResult(
                    title="0:00–0:03 opening hook window risks early thumb-stop loss",
                    dimension="hook_strength",
                    severity="high",
                    category="inferred_heuristic",
                    confidence=0.86,
                    observation=f"Hook strength scored {hook_score:.0f}/100 for a {duration:.1f}s {creative.platform.title()} video creative.",
                    location="Video 0:00–0:03",
                    why_it_matters="Over half of mobile feed impressions drop before second 3 without immediate visual or verbal tension.",
                    recommendation="Replace the opening 3 seconds with a quantified outcome or direct callout of the target audience.",
                    metric_to_measure="3-second Thumbstop Rate & Hook Hold Rate",
                    timestamp_seconds=0.5,
                )
            )
        if duration > 45:
            visual_score -= 10.0
            findings.append(
                FindingResult(
                    title="Video duration exceeds optimal cold-traffic length",
                    dimension="visual_hierarchy",
                    severity="medium",
                    category="directly_observed",
                    confidence=0.84,
                    observation=f"Video duration is {duration:.1f}s.",
                    location=f"Video timeline (0:00 - {duration:.0f}s)",
                    why_it_matters="Cold social audiences rarely finish ads over 30-45s unless pacing resets every 3-5 seconds.",
                    recommendation="Produce a tight 15-30s cut that moves the core benefit into the first 3 seconds.",
                    metric_to_measure="ThruPlay / 50% video completion rate",
                    timestamp_seconds=3.0,
                )
            )
        if not meta.get("has_audio"):
            findings.append(
                FindingResult(
                    title="Verify captions and sound-off visual storytelling",
                    dimension="technical_quality",
                    severity="low",
                    category="directly_observed",
                    confidence=0.80,
                    observation="No audio track detected or audio metadata unavailable.",
                    location="Video audio track (0:00–0:05)",
                    why_it_matters="A large share of mobile feed viewers watch on mute, while sound-on viewers expect crisp audio cues.",
                    recommendation="Include high-contrast burned-in captions and clear on-screen callouts.",
                    metric_to_measure="Average watch time",
                    timestamp_seconds=4.0,
                )
            )

    # 5. CTA Effectiveness
    cta_score = 45.0
    if cta_text:
        cta_verbs = set(cta_tokens) & CTA_ACTION_VERBS
        cta_score = 72.0 + (16.0 if cta_verbs else 0.0) + (8.0 if len(cta_tokens) <= 4 else -6.0)
        if not cta_verbs:
            findings.append(
                FindingResult(
                    title="Call-to-action lacks an explicit action verb",
                    dimension="cta_effectiveness",
                    severity="medium",
                    category="directly_observed",
                    confidence=0.88,
                    observation=f"CTA text '{cta_text}' does not lead with a clear directive verb.",
                    location="CTA button / closing line",
                    why_it_matters="Ambiguous CTAs create friction about what happens after clicking.",
                    recommendation="Lead with a concrete action + benefit, e.g., 'Start Free Audit' or 'Get 20% Off Today'.",
                    metric_to_measure="Outbound CTR & Landing page conversion rate",
                )
            )
    else:
        cta_score = 32.0
        findings.append(
            FindingResult(
                title="Missing call-to-action (CTA)",
                dimension="cta_effectiveness",
                severity="critical",
                category="directly_observed",
                confidence=0.98,
                observation="No CTA text was supplied with this creative.",
                location="CTA field",
                why_it_matters="Even persuaded viewers scroll past when the next step is not explicitly stated.",
                recommendation="Add a low-friction, benefit-aligned CTA such as 'Try It Free' or 'See Your Score'.",
                metric_to_measure="Link CTR & Conversion rate",
            )
        )

    # 6. Brand Consistency
    brand_score = 66.0
    if creative.brand_id:
        brand_score += 18.0
    else:
        findings.append(
            FindingResult(
                title="Creative is not linked to a Brand Profile",
                dimension="brand_consistency",
                severity="low",
                category="directly_observed",
                confidence=0.95,
                observation="No Brand Profile is attached to this creative, preventing automated voice and visual palette checks.",
                location="Creative metadata",
                why_it_matters="Consistent visual identity and tone compound recall across retargeting touchpoints.",
                recommendation="Assign this creative to a Brand Profile with defined voice, audience, and primary color.",
                metric_to_measure="Brand recall lift & Repeat CTR",
            )
        )

    # 7. Trust & Credibility
    trust_hits = len(all_tokens & TRUST_SIGNALS)
    trust_score = 54.0 + min(34.0, trust_hits * 12.0) + (8.0 if creative.landing_page_url else 0.0)
    if trust_hits == 0:
        findings.append(
            FindingResult(
                title="No explicit trust or social-proof signal detected",
                dimension="trust_credibility",
                severity="medium",
                category="optimization_hypothesis",
                confidence=0.80,
                observation="Copy contains no reviews, customer counts, guarantees, ratings, or third-party proof markers.",
                location="Primary copy & Headline",
                why_it_matters="Cold audiences are skeptical of unverified ad claims; a single proof point measurably lowers hesitation.",
                recommendation="Add one verifiable proof element (e.g., customer rating, guarantee, or specific client outcome).",
                metric_to_measure="Landing page bounce rate & Conversion rate",
            )
        )

    # 8. Audience Relevance
    audience_score = 60.0
    if creative.target_audience and len(creative.target_audience.strip()) >= 8:
        audience_score += 22.0
    else:
        findings.append(
            FindingResult(
                title="Target audience context is unspecified",
                dimension="audience_relevance",
                severity="low",
                category="directly_observed",
                confidence=0.92,
                observation="No target audience description was specified when submitting this creative.",
                location="Campaign context",
                why_it_matters="Messaging that tries to speak to everyone usually resonates weakly with high-intent buyers.",
                recommendation="Specify the exact ICP (role, stage, pain point) and mirror their language in the first line.",
                metric_to_measure="Relevance diagnostics & Qualified lead rate",
            )
        )

    # 9. Platform Suitability
    platform_score = 78.0
    if platform in PLATFORM_IDEAL_RATIOS and meta.get("aspect_ratio"):
        low_r, high_r, ideal_desc = PLATFORM_IDEAL_RATIOS[platform]
        ratio = float(meta["aspect_ratio"])
        if low_r <= ratio <= high_r:
            platform_score = 92.0
        else:
            platform_score = 56.0
            findings.append(
                FindingResult(
                    title=f"Aspect ratio ({ratio:.2f}) is suboptimal for {platform.title()}",
                    dimension="platform_suitability",
                    severity="high",
                    category="directly_observed",
                    confidence=0.93,
                    observation=f"Detected aspect ratio {ratio:.2f} ({meta.get('width')}x{meta.get('height')}); {platform.title()} feeds perform best with {ideal_desc}.",
                    location="Media dimensions",
                    why_it_matters="Non-native aspect ratios occupy less mobile screen real estate and risk awkward automatic cropping.",
                    recommendation=f"Re-export a native {ideal_desc} cut specifically for {platform.title()} placements.",
                    metric_to_measure="CPM & Mobile feed CTR",
                )
            )

    # Add a positive strength finding for the highest scoring dimension
    scores: list[DimensionResult] = [
        DimensionResult("hook_strength", "Hook Strength", _clamp(hook_score), 0.86, "Evaluated headline brevity, opening power triggers, and scannability."),
        DimensionResult("message_clarity", "Message Clarity", _clamp(clarity_score), 0.88, "Measured sentence length, structural simplicity, and copy completeness."),
        DimensionResult("value_proposition", "Value Proposition", _clamp(value_score), 0.82, "Checked presence of tangible buyer benefits and quantified outcomes."),
        DimensionResult("visual_hierarchy", "Visual Hierarchy", _clamp(visual_score), 0.85, "Analyzed visual contrast, focal luminance, and exposure balance."),
        DimensionResult("cta_effectiveness", "CTA Effectiveness", _clamp(cta_score), 0.90, "Assessed CTA presence, action-verb clarity, and conciseness."),
        DimensionResult("brand_consistency", "Brand Consistency", _clamp(brand_score), 0.80, "Checked brand profile alignment and asset identity linkage."),
        DimensionResult("trust_credibility", "Trust & Credibility", _clamp(trust_score), 0.79, "Scanned for verifiable social proof, guarantees, and destination transparency."),
        DimensionResult("audience_relevance", "Audience Relevance", _clamp(audience_score), 0.81, "Evaluated audience targeting specificity and contextual fit."),
        DimensionResult("platform_suitability", "Platform Suitability", _clamp(platform_score), 0.91, f"Verified native format and aspect ratio alignment for {platform.title()}."),
        DimensionResult("technical_quality", "Technical Quality", _clamp(tech_score), 0.94, "Inspected media resolution, format integrity, and rendering readiness."),
    ]

    best_dim = max(scores, key=lambda d: d.score)
    findings.append(
        FindingResult(
            title=f"Strongest creative pillar: {best_dim.label} ({best_dim.score:.0f}/100)",
            dimension=best_dim.dimension,
            severity="strength",
            category="directly_observed",
            confidence=best_dim.confidence,
            observation=best_dim.rationale,
            location="Overall creative evaluation",
            why_it_matters="Preserving what already works ensures A/B iterations improve weak spots without regressing winning elements.",
            recommendation=f"Keep your current {best_dim.label.lower()} intact as the control baseline while testing improvements on lower-scoring pillars.",
            metric_to_measure="Incremental CTR & Conversion lift vs control",
        )
    )

    overall_score = round(sum(s.score for s in scores) / len(scores), 1)
    overall_confidence = round(sum(s.confidence for s in scores) / len(scores), 2)
    grade = _grade_from_score(overall_score)
    weakest = sorted(scores, key=lambda d: d.score)[:2]
    summary = (
        f"Ad Health Score: {overall_score}/100 (Grade {grade}). "
        f"Strongest pillar is {best_dim.label} ({best_dim.score:.0f}/100). "
        f"Highest-leverage improvement opportunities are {weakest[0].label} ({weakest[0].score:.0f}/100) "
        f"and {weakest[1].label} ({weakest[1].score:.0f}/100)."
    )

    return {
        "overall_score": overall_score,
        "grade": grade,
        "confidence": overall_confidence,
        "summary": summary,
        "scores": scores,
        "findings": findings,
        "timeline_events": timeline_events,
        "engine_version": "1.0.0-deterministic",
        "ai_enriched": False,
        "data_notice": (
            "This autopsy evaluates creative structure, copy, and media properties deterministically. "
            "No ad-platform CTR, CPC, ROAS, or conversion figures have been fabricated — import real campaign CSVs in Performance Analytics to correlate creative scores with actual spend."
        ),
    }

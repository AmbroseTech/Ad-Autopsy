"""CSV performance data parsing, real metric calculation, and A/B statistical significance."""

from __future__ import annotations

import csv
import io
import math
from typing import Any


def parse_performance_csv(csv_text: str) -> list[dict[str, Any]]:
    """Parse user-uploaded CSV and compute real CTR, CPC, CPM, CVR, and ROAS."""
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    if not reader.fieldnames:
        raise ValueError("CSV file is empty or missing header row.")

    normalized_fields = {f.strip().lower(): f for f in reader.fieldnames if f}
    required = {"creative_label", "impressions", "clicks", "spend"}
    missing = required - set(normalized_fields.keys())
    if missing:
        raise ValueError(f"CSV is missing required columns: {', '.join(sorted(missing))}")

    rows: list[dict[str, Any]] = []
    for idx, raw in enumerate(reader, start=2):
        def _get(key: str, default: str = "") -> str:
            orig = normalized_fields.get(key)
            return (raw.get(orig) or default).strip() if orig else default

        label = _get("creative_label")
        if not label:
            continue

        try:
            impressions = max(0, int(float(_get("impressions", "0"))))
            clicks = max(0, int(float(_get("clicks", "0"))))
            conversions = max(0, int(float(_get("conversions", "0"))))
            spend = max(0.0, float(_get("spend", "0")))
            revenue = max(0.0, float(_get("revenue", "0")))
        except ValueError as exc:
            raise ValueError(f"Invalid numeric value on row {idx}: {exc}") from exc

        ctr = round((clicks / impressions) * 100.0, 3) if impressions > 0 else 0.0
        cpc = round(spend / clicks, 3) if clicks > 0 else 0.0
        cpm = round((spend / impressions) * 1000.0, 3) if impressions > 0 else 0.0
        cvr = round((conversions / clicks) * 100.0, 3) if clicks > 0 else 0.0
        roas = round(revenue / spend, 3) if spend > 0 else 0.0

        rows.append(
            {
                "creative_label": label,
                "platform": _get("platform", "meta").lower() or "meta",
                "date_label": _get("date", "2026-01-01") or "2026-01-01",
                "impressions": impressions,
                "clicks": clicks,
                "conversions": conversions,
                "spend": round(spend, 2),
                "revenue": round(revenue, 2),
                "ctr": ctr,
                "cpc": cpc,
                "cpm": cpm,
                "cvr": cvr,
                "roas": roas,
            }
        )

    if not rows:
        raise ValueError("No valid data rows found in CSV.")
    return rows


def evaluate_ab_significance(
    imp_a: int, conv_a: int, imp_b: int, conv_b: int
) -> dict[str, Any]:
    """Two-proportion z-test for A/B experiment variants."""
    if imp_a < 30 or imp_b < 30:
        return {
            "is_significant": False,
            "p_value": None,
            "z_score": None,
            "note": "Insufficient sample size (need at least 30 impressions/trials per variant).",
        }

    p1 = conv_a / imp_a
    p2 = conv_b / imp_b
    pooled = (conv_a + conv_b) / (imp_a + imp_b)
    se = math.sqrt(max(pooled * (1.0 - pooled) * (1.0 / imp_a + 1.0 / imp_b), 1e-12))
    z = (p2 - p1) / se
    # Two-tailed p-value using complementary error function
    p_value = round(math.erfc(abs(z) / math.sqrt(2.0)), 4)
    is_sig = p_value < 0.05
    lift_pct = round(((p2 - p1) / p1) * 100.0, 1) if p1 > 0 else 0.0

    return {
        "is_significant": is_sig,
        "p_value": p_value,
        "z_score": round(z, 3),
        "lift_pct": lift_pct,
        "note": (
            f"Statistically significant difference (p={p_value}, lift={lift_pct:+.1f}%)."
            if is_sig
            else f"Not yet statistically significant (p={p_value}). Continue collecting data before declaring a winner."
        ),
    }

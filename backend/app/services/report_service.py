"""Professional PDF report generator using ReportLab (supports Agency White-Label mode)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.config import get_settings
from app.models.entities import Analysis, Creative, Workspace


def generate_autopsy_pdf(
    workspace: Workspace,
    creative: Creative,
    analysis: Analysis,
    title: str,
    agency_white_label: bool = False,
    client_name: str | None = None,
) -> str:
    """Render a clean, evidence-backed executive PDF report and return its file path."""
    settings = get_settings()
    settings.ensure_directories()
    pdf_path = Path(settings.REPORT_DIR) / f"report_{uuid.uuid4().hex}.pdf"

    doc = SimpleDocTemplate(
        str(pdf_path),
        pagesize=letter,
        rightMargin=0.65 * inch,
        leftMargin=0.65 * inch,
        topMargin=0.65 * inch,
        bottomMargin=0.65 * inch,
    )

    styles = getSampleStyleSheet()
    brand_title = (
        workspace.agency_brand_name
        if agency_white_label and workspace.agency_brand_name
        else "AdAutopsy Intelligence Report"
    )
    accent = colors.HexColor("#4F46E5")

    h1 = ParagraphStyle("H1", parent=styles["Heading1"], textColor=colors.HexColor("#0F172A"), fontSize=18, spaceAfter=6)
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=accent, fontSize=13, spaceBefore=12, spaceAfter=6)
    meta_style = ParagraphStyle("Meta", parent=styles["Normal"], textColor=colors.HexColor("#475569"), fontSize=9)
    body = ParagraphStyle("Body", parent=styles["Normal"], textColor=colors.HexColor("#1E293B"), fontSize=10, leading=14)

    story = []
    story.append(Paragraph(brand_title, meta_style))
    story.append(Paragraph(title, h1))

    subtitle_parts = [
        f"Creative: <b>{creative.title}</b>",
        f"Platform: <b>{creative.platform.title()}</b>",
        f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
    ]
    if client_name:
        subtitle_parts.insert(0, f"Client: <b>{client_name}</b>")
    story.append(Paragraph(" &nbsp;|&nbsp; ".join(subtitle_parts), meta_style))
    story.append(Spacer(1, 14))

    # Executive Summary Box
    story.append(Paragraph("Executive Diagnosis", h2))
    story.append(
        Paragraph(
            f"<b>Overall Ad Health Score:</b> {analysis.overall_score or 0:.1f} / 100 "
            f"(Grade {analysis.grade or 'N/A'}) &nbsp;&bull;&nbsp; "
            f"<b>Confidence:</b> {int((analysis.confidence or 0) * 100)}%",
            body,
        )
    )
    story.append(Spacer(1, 6))
    story.append(Paragraph(analysis.summary or "Deterministic creative analysis complete.", body))
    story.append(Spacer(1, 6))
    story.append(Paragraph(f"<i>Data Integrity Notice: {analysis.data_notice}</i>", meta_style))
    story.append(Spacer(1, 12))

    # 10-Dimension Score Table
    story.append(Paragraph("10-Dimension Ad Health Breakdown", h2))
    table_data = [["Dimension", "Score", "Confidence", "Rationale"]]
    for sc in analysis.scores:
        table_data.append(
            [
                sc.label,
                f"{sc.score:.0f}/100",
                f"{int(sc.confidence * 100)}%",
                Paragraph(sc.rationale, meta_style),
            ]
        )

    table = Table(table_data, colWidths=[1.6 * inch, 0.8 * inch, 0.85 * inch, 3.95 * inch])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E293B")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), 9),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 14))

    # Evidence-Backed Findings
    story.append(Paragraph("Evidence-Backed Findings & Action Plan", h2))
    for idx, f in enumerate(analysis.findings, start=1):
        story.append(
            Paragraph(
                f"<b>{idx}. [{f.severity.upper()}] {f.title}</b> "
                f"<i>({f.category.replace('_', ' ')} &bull; {int(f.confidence * 100)}% confidence &bull; {f.location})</i>",
                body,
            )
        )
        story.append(Paragraph(f"<b>Observed:</b> {f.observation}", meta_style))
        story.append(Paragraph(f"<b>Why it matters:</b> {f.why_it_matters}", meta_style))
        story.append(Paragraph(f"<b>Action:</b> {f.recommendation} <b>Measure:</b> {f.metric_to_measure}", meta_style))
        story.append(Spacer(1, 8))

    doc.build(story)
    return str(pdf_path)

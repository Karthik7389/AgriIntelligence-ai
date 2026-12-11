"""Reports router: generate PDF, Excel, CSV exports."""
import io
import json
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from typing import Optional
from app.state import state
from app.services import analytics_engine as ae
from app.services.bootstrap import ensure_data_loaded

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _require_data():
    ensure_data_loaded()
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded.")
    return state.integrated_df


@router.get("/generate/csv")
async def generate_csv(crop: Optional[str] = None, state_f: Optional[str] = None):
    df = _require_data()
    if crop:
        df = df[df["Crop"] == crop]
    if state_f:
        df = df[df["State"] == state_f]
    csv_bytes = df.to_csv(index=False).encode("utf-8")
    return StreamingResponse(io.BytesIO(csv_bytes), media_type="text/csv",
                             headers={"Content-Disposition": "attachment; filename=agriintelligence_export.csv"})


@router.get("/generate/excel")
async def generate_excel(crop: Optional[str] = None, state_f: Optional[str] = None):
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter
    except ImportError:
        raise HTTPException(500, "openpyxl not installed.")
    df = _require_data()
    if crop:
        df = df[df["Crop"] == crop]
    if state_f:
        df = df[df["State"] == state_f]

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Integrated Data"

    # Header styling
    header_fill = PatternFill("solid", fgColor="1E3A5F")
    header_font = Font(color="FFFFFF", bold=True)
    for col_idx, col_name in enumerate(df.columns, 1):
        cell = ws.cell(row=1, column=col_idx, value=col_name)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
        ws.column_dimensions[get_column_letter(col_idx)].width = max(12, len(str(col_name)) + 2)

    for row_idx, row in enumerate(df.itertuples(index=False), 2):
        for col_idx, val in enumerate(row, 1):
            ws.cell(row=row_idx, column=col_idx, value=val if val == val else None)

    # Summary sheet
    ws2 = wb.create_sheet("Summary")
    kpis = ae.overview_kpis(state.integrated_df)
    for i, (k, v) in enumerate(kpis.items(), 1):
        ws2.cell(row=i, column=1, value=k)
        ws2.cell(row=i, column=2, value=str(v))

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                             headers={"Content-Disposition": "attachment; filename=agriintelligence_report.xlsx"})


@router.get("/generate/pdf")
async def generate_pdf(crop: Optional[str] = None, state_f: Optional[str] = None):
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm
        from reportlab.lib import colors
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
        from reportlab.lib.enums import TA_CENTER, TA_LEFT
    except ImportError:
        raise HTTPException(500, "reportlab not installed.")

    df = _require_data()
    if crop:
        df = df[df["Crop"] == crop]
    if state_f:
        df = df[df["State"] == state_f]

    kpis = ae.overview_kpis(state.integrated_df)
    top_crops = ae.top_crops(state.integrated_df, n=10)
    top_states = ae.top_states(state.integrated_df, n=10)
    integration = state.integration_report or {}

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, topMargin=2*cm, bottomMargin=2*cm,
                             leftMargin=2*cm, rightMargin=2*cm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("Title", parent=styles["Title"], fontSize=20,
                                  textColor=colors.HexColor("#1E3A5F"), spaceAfter=6)
    h2_style = ParagraphStyle("H2", parent=styles["Heading2"], fontSize=13,
                               textColor=colors.HexColor("#2563EB"), spaceBefore=12, spaceAfter=4)
    body_style = styles["Normal"]
    body_style.fontSize = 10

    story = []
    story.append(Paragraph("AgriIntelligence AI — Agricultural Intelligence Report", title_style))
    story.append(Paragraph("Predict. Explain. Optimize. Grow Smarter.", styles["Normal"]))
    story.append(Spacer(1, 0.4*cm))
    story.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#2563EB")))
    story.append(Spacer(1, 0.4*cm))

    # Executive Summary
    story.append(Paragraph("1. Executive Summary", h2_style))
    story.append(Paragraph(
        f"Dataset contains {kpis.get('total_records')} records, "
        f"{kpis.get('total_crops')} crops, {kpis.get('total_states')} states, "
        f"years {kpis.get('year_range', ['N/A', 'N/A'])[0]}–{kpis.get('year_range', ['N/A', 'N/A'])[-1]}. "
        f"Average crop yield: {kpis.get('avg_yield')}. "
        f"Best performing crop by average yield: {kpis.get('best_crop_by_yield')}.", body_style))

    # Integration Report
    story.append(Paragraph("2. Data Integration Health", h2_style))
    story.append(Paragraph(
        f"Crop records: {integration.get('total_crop_records')} | "
        f"Fully integrated: {integration.get('fully_integrated_records')} | "
        f"Join success rate: {integration.get('join_success_rate_pct')}%", body_style))

    # Model
    if state.training_results:
        best = state.training_results.get("best_model_name", "N/A")
        leaderboard = state.training_results.get("leaderboard", [])
        best_entry = next((m for m in leaderboard if m.get("name") == best), {})
        tm = best_entry.get("test_metrics", {})
        story.append(Paragraph("3. Model Performance", h2_style))
        story.append(Paragraph(
            f"Best model: {best}. Test MAE: {tm.get('MAE')}, RMSE: {tm.get('RMSE')}, R²: {tm.get('R2')}.",
            body_style))

    # Top Crops table
    story.append(Paragraph("4. Top Crops by Average Yield", h2_style))
    table_data = [["Rank", "Crop", "Average Yield"]] + \
                 [[i+1, r["crop"], r["value"]] for i, r in enumerate(top_crops)]
    t = Table(table_data, colWidths=[2*cm, 7*cm, 5*cm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A5F")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F0F4FF")]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
    ]))
    story.append(t)

    story.append(Spacer(1, 0.4*cm))
    story.append(Paragraph(
        "Limitations: State-level soil values do not represent every farm. "
        "Predictions are model estimates, not guarantees. "
        "Observational associations do not prove causation.", body_style))

    doc.build(story)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf",
                             headers={"Content-Disposition": "attachment; filename=agriintelligence_report.pdf"})

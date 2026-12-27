import csv
import io
from datetime import datetime, timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def generate_student_csv(student_dict: dict) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Student ID",
            "Student Name",
            "Department",
            "Branch",
            "Semester",
            "Section",
            "Attendance (%)",
            "Internal Marks",
            "Assignment Marks",
            "Quiz Marks",
            "Previous Marks",
            "Actual Final Marks",
            "Predicted Final Marks",
            "Performance Category",
            "Model Version",
            "Model Type",
            "Prediction Date",
            "Report Generated At",
        ]
    )
    rec = student_dict.get("latest_academic_record") or {}
    pred = student_dict.get("latest_prediction") or {}
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    writer.writerow(
        [
            student_dict.get("student_id", ""),
            student_dict.get("student_name", ""),
            student_dict.get("department", ""),
            student_dict.get("branch", ""),
            student_dict.get("semester", ""),
            student_dict.get("section", ""),
            rec.get("attendance", ""),
            rec.get("internal_marks", ""),
            rec.get("assignment_marks", ""),
            rec.get("quiz_marks", ""),
            rec.get("previous_marks", ""),
            rec.get("actual_final_marks", ""),
            pred.get("predicted_marks", "Not Predicted"),
            pred.get("performance_category", "N/A"),
            pred.get("model_version", "N/A"),
            "DEMO (Synthetic)" if pred.get("is_demo_prediction") else ("Historical" if pred else "N/A"),
            pred.get("created_at", ""),
            generated_at,
        ]
    )
    return output.getvalue()


def generate_class_csv(students: list[dict]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Student ID",
            "Student Name",
            "Department",
            "Branch",
            "Semester",
            "Section",
            "Attendance (%)",
            "Internal Marks",
            "Assignment Marks",
            "Quiz Marks",
            "Previous Marks",
            "Predicted Final Marks",
            "Performance Category",
            "Model Version",
            "Model Type",
            "Prediction Date",
        ]
    )
    for s in students:
        rec = s.get("latest_academic_record") or {}
        pred = s.get("latest_prediction") or {}
        writer.writerow(
            [
                s.get("student_id", ""),
                s.get("student_name", ""),
                s.get("department", ""),
                s.get("branch", ""),
                s.get("semester", ""),
                s.get("section", ""),
                rec.get("attendance", ""),
                rec.get("internal_marks", ""),
                rec.get("assignment_marks", ""),
                rec.get("quiz_marks", ""),
                rec.get("previous_marks", ""),
                pred.get("predicted_marks", ""),
                pred.get("performance_category", ""),
                pred.get("model_version", ""),
                "DEMO (Synthetic)" if pred.get("is_demo_prediction") else ("Historical" if pred else ""),
                pred.get("created_at", ""),
            ]
        )
    return output.getvalue()


def generate_student_pdf(student_dict: dict, model_info: dict | None) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
    )
    styles = getSampleStyleSheet()
    navy = colors.HexColor("#0F294A")
    slate = colors.HexColor("#475569")
    light_bg = colors.HexColor("#F1F5F9")

    title_style = ParagraphStyle(
        "ReportTitle", parent=styles["Heading1"], fontSize=18, textColor=navy, spaceAfter=4
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle", parent=styles["Normal"], fontSize=10, textColor=slate, spaceAfter=12
    )
    section_style = ParagraphStyle(
        "SectionHeading", parent=styles["Heading2"], fontSize=12, textColor=navy, spaceBefore=10, spaceAfter=6
    )

    rec = student_dict.get("latest_academic_record") or {}
    pred = student_dict.get("latest_prediction") or {}
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    story = [
        Paragraph("STUDENT PERFORMANCE ANALYTICS", title_style),
        Paragraph(f"Individual Academic Performance &amp; Prediction Report | Generated: {generated_at}", subtitle_style),
    ]

    if pred and pred.get("is_demo_prediction"):
        warn_style = ParagraphStyle(
            "WarnStyle",
            parent=styles["Normal"],
            fontSize=9,
            textColor=colors.HexColor("#92400E"),
            backColor=colors.HexColor("#FEF3C7"),
            borderPadding=6,
            spaceAfter=10,
        )
        story.append(
            Paragraph(
                "<b>DEMO MODEL NOTICE:</b> This prediction was generated using a synthetic demonstration dataset. "
                "Predicted marks are estimates for demonstration and academic guidance, not guaranteed examination results.",
                warn_style,
            )
        )

    story.append(Paragraph("Student Profile", section_style))
    profile_data = [
        ["Student ID", str(student_dict.get("student_id", "")), "Full Name", str(student_dict.get("student_name", ""))],
        ["Department", str(student_dict.get("department", "")), "Branch", str(student_dict.get("branch", ""))],
        ["Semester", str(student_dict.get("semester", "")), "Section", str(student_dict.get("section", ""))],
    ]
    profile_table = Table(profile_data, colWidths=[35 * mm, 52 * mm, 32 * mm, 55 * mm])
    profile_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), light_bg),
                ("BACKGROUND", (2, 0), (2, -1), light_bg),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0F172A")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(profile_table)

    story.append(Paragraph("Academic Inputs", section_style))
    inputs_data = [
        ["Metric", "Score / Value", "Scale"],
        ["Attendance Percentage (X1)", f"{rec.get('attendance', 'N/A')}%", "0 - 100%"],
        ["Internal Exam Marks (X2)", f"{rec.get('internal_marks', 'N/A')}", "0 - 100"],
        ["Assignment Marks (X3)", f"{rec.get('assignment_marks', 'N/A')}", "0 - 100"],
        ["Quiz Marks (X4)", f"{rec.get('quiz_marks', 'N/A')}", "0 - 100"],
        ["Previous Exam Marks (X5)", f"{rec.get('previous_marks', 'N/A')}", "0 - 100"],
    ]
    if rec.get("actual_final_marks") is not None:
        inputs_data.append(["Actual Final Marks", f"{rec.get('actual_final_marks')}", "0 - 100"])

    inputs_table = Table(inputs_data, colWidths=[75 * mm, 50 * mm, 49 * mm])
    inputs_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, light_bg]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(inputs_table)

    story.append(Paragraph("Prediction &amp; Model Summary", section_style))
    pred_marks = pred.get("predicted_marks", "Not Yet Predicted")
    pred_cat = pred.get("performance_category", "N/A")
    model_ver = pred.get("model_version") or (model_info.get("model_version") if model_info else "None")
    model_type = (
        "DEMO MODEL (Synthetic)"
        if (pred.get("is_demo_prediction") or (model_info and model_info.get("is_demo_model")))
        else "Historical Model"
    )
    pred_data = [
        ["Predicted Final Marks (Y)", str(pred_marks), "Performance Category", str(pred_cat)],
        ["Model Version", str(model_ver), "Model Dataset Type", model_type],
        ["Prediction Timestamp", str(pred.get("created_at", "N/A"))[:19], "Algorithm", "Multiple Linear Regression"],
    ]
    pred_table = Table(pred_data, colWidths=[45 * mm, 42 * mm, 42 * mm, 45 * mm])
    pred_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), light_bg),
                ("BACKGROUND", (2, 0), (2, -1), light_bg),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(pred_table)
    story.append(Spacer(1, 10))
    story.append(
        Paragraph(
            "Note: Predicted marks are statistical estimates from Multiple Linear Regression modelling and should be used as academic guidance rather than confirmed examination results.",
            subtitle_style,
        )
    )

    doc.build(story)
    return buffer.getvalue()


def generate_class_pdf(
    students: list[dict],
    title: str,
    model_info: dict | None,
    summary_stats: dict,
) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        rightMargin=14 * mm,
        leftMargin=14 * mm,
        topMargin=14 * mm,
        bottomMargin=14 * mm,
    )
    styles = getSampleStyleSheet()
    navy = colors.HexColor("#0F294A")
    slate = colors.HexColor("#475569")
    light_bg = colors.HexColor("#F1F5F9")

    title_style = ParagraphStyle(
        "ClassTitle", parent=styles["Heading1"], fontSize=16, textColor=navy, spaceAfter=3
    )
    subtitle_style = ParagraphStyle(
        "ClassSubtitle", parent=styles["Normal"], fontSize=9.5, textColor=slate, spaceAfter=10
    )

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    model_label = "No Active Model"
    if model_info:
        kind = "DEMO MODEL (Synthetic)" if model_info.get("is_demo_model") else "Historical Model"
        model_label = f"{model_info.get('model_version')} [{kind}]"

    story = [
        Paragraph(f"STUDENT PERFORMANCE ANALYTICS — {title}", title_style),
        Paragraph(f"Generated: {generated_at} | Active Model: {model_label}", subtitle_style),
    ]

    summary_data = [
        [
            "Total Students",
            str(summary_stats.get("total_students", len(students))),
            "Average Predicted",
            str(summary_stats.get("average_predicted", "N/A")),
            "Highest Predicted",
            str(summary_stats.get("highest_predicted", "N/A")),
            "Lowest Predicted",
            str(summary_stats.get("lowest_predicted", "N/A")),
        ]
    ]
    summary_table = Table(summary_data, colWidths=[30 * mm, 24 * mm, 36 * mm, 24 * mm, 36 * mm, 24 * mm, 34 * mm, 24 * mm])
    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), light_bg),
                ("FONTNAME", (0, 0), (0, 0), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, 0), "Helvetica-Bold"),
                ("FONTNAME", (4, 0), (4, 0), "Helvetica-Bold"),
                ("FONTNAME", (6, 0), (6, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(summary_table)
    story.append(Spacer(1, 8))

    table_data = [
        [
            "ID",
            "Name",
            "Dept",
            "Sem/Sec",
            "Att%",
            "Int",
            "Assign",
            "Quiz",
            "Prev",
            "Predicted",
            "Category",
        ]
    ]
    for s in students:
        rec = s.get("latest_academic_record") or {}
        pred = s.get("latest_prediction") or {}
        table_data.append(
            [
                str(s.get("student_id", ""))[:14],
                str(s.get("student_name", ""))[:22],
                str(s.get("department", ""))[:14],
                f"S{s.get('semester', '')}-{s.get('section', '')}",
                str(rec.get("attendance", "-")),
                str(rec.get("internal_marks", "-")),
                str(rec.get("assignment_marks", "-")),
                str(rec.get("quiz_marks", "-")),
                str(rec.get("previous_marks", "-")),
                str(pred.get("predicted_marks", "-")),
                str(pred.get("performance_category", "-")),
            ]
        )

    col_widths = [24 * mm, 42 * mm, 28 * mm, 18 * mm, 16 * mm, 15 * mm, 17 * mm, 15 * mm, 15 * mm, 22 * mm, 36 * mm]
    main_table = Table(table_data, colWidths=col_widths, repeatRows=1)
    main_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, light_bg]),
                ("PADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(main_table)

    doc.build(story)
    return buffer.getvalue()

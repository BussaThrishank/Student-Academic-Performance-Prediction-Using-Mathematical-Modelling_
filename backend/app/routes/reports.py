from flask import Blueprint, Response, jsonify, request
from flask_login import login_required

from ..extensions import db
from ..ml.predictor import get_active_model_record
from ..models import Student
from ..utils.reports import (
    generate_class_csv,
    generate_class_pdf,
    generate_student_csv,
    generate_student_pdf,
)

reports_bp = Blueprint("reports", __name__, url_prefix="/api/reports")


@reports_bp.route("/students/<int:student_pk>", methods=["GET"])
@login_required
def student_report(student_pk: int):
    student = db.session.get(Student, student_pk)
    if not student:
        return jsonify({"error": "Student not found"}), 404

    fmt = request.args.get("format", "json").strip().lower()
    student_dict = student.to_dict(include_details=True)
    active_model = get_active_model_record()
    model_info = active_model.to_dict() if active_model else None

    if fmt == "csv":
        csv_data = generate_student_csv(student_dict)
        return Response(
            csv_data,
            mimetype="text/csv",
            headers={
                "Content-Disposition": f"attachment; filename=student_{student.student_id}_report.csv"
            },
        )

    if fmt == "pdf":
        pdf_bytes = generate_student_pdf(student_dict, model_info)
        return Response(
            pdf_bytes,
            mimetype="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=student_{student.student_id}_report.pdf"
            },
        )

    return jsonify({"student": student_dict, "model": model_info}), 200


@reports_bp.route("/class", methods=["GET"])
@login_required
def class_report():
    fmt = request.args.get("format", "json").strip().lower()
    department = request.args.get("department", "").strip()
    semester = request.args.get("semester", "").strip()
    section = request.args.get("section", "").strip()

    query = Student.query
    title_parts = []
    if department:
        query = query.filter(Student.department == department)
        title_parts.append(department)
    if semester:
        try:
            sem_int = int(semester)
            query = query.filter(Student.semester == sem_int)
            title_parts.append(f"Semester {sem_int}")
        except ValueError:
            return jsonify({"error": "Semester must be an integer"}), 400
    if section:
        sec_up = section.upper()
        query = query.filter(Student.section == sec_up)
        title_parts.append(f"Section {sec_up}")

    students = query.order_by(Student.semester.asc(), Student.section.asc(), Student.student_id.asc()).all()
    student_dicts = [s.to_dict() for s in students]

    predicted_scores = [
        float(s["latest_prediction"]["predicted_marks"])
        for s in student_dicts
        if s.get("latest_prediction")
    ]
    summary_stats = {
        "total_students": len(student_dicts),
        "predicted_count": len(predicted_scores),
        "average_predicted": round(sum(predicted_scores) / len(predicted_scores), 2)
        if predicted_scores
        else "N/A",
        "highest_predicted": round(max(predicted_scores), 2) if predicted_scores else "N/A",
        "lowest_predicted": round(min(predicted_scores), 2) if predicted_scores else "N/A",
    }

    title = " / ".join(title_parts) if title_parts else "Complete Class Performance Report"
    active_model = get_active_model_record()
    model_info = active_model.to_dict() if active_model else None

    if fmt == "csv":
        csv_data = generate_class_csv(student_dicts)
        return Response(
            csv_data,
            mimetype="text/csv",
            headers={"Content-Disposition": "attachment; filename=class_performance_report.csv"},
        )

    if fmt == "pdf":
        pdf_bytes = generate_class_pdf(student_dicts, title, model_info, summary_stats)
        return Response(
            pdf_bytes,
            mimetype="application/pdf",
            headers={"Content-Disposition": "attachment; filename=class_performance_report.pdf"},
        )

    return (
        jsonify(
            {
                "title": title,
                "summary": summary_stats,
                "students": student_dicts,
                "model": model_info,
            }
        ),
        200,
    )

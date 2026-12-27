from flask import Blueprint, jsonify, request
from flask_login import login_required
from sqlalchemy import asc, desc, or_

from ..extensions import db
from ..ml.predictor import ModelNotTrainedError, predict_single
from ..models import AcademicRecord, Prediction, Student
from ..utils.validators import validate_student_payload

students_bp = Blueprint("students", __name__, url_prefix="/api/students")


@students_bp.route("", methods=["GET"])
@login_required
def list_students():
    search = request.args.get("search", "").strip()
    department = request.args.get("department", "").strip()
    semester = request.args.get("semester", "").strip()
    section = request.args.get("section", "").strip()
    sort_by = request.args.get("sort_by", "created_at").strip()
    sort_dir = request.args.get("sort_dir", "desc").strip().lower()

    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(100, max(1, int(request.args.get("per_page", 15))))
    except ValueError:
        return jsonify({"error": "Invalid pagination parameters"}), 400

    query = Student.query

    if search:
        like = f"%{search}%"
        query = query.filter(
            or_(
                Student.student_id.ilike(like),
                Student.student_name.ilike(like),
                Student.department.ilike(like),
                Student.branch.ilike(like),
            )
        )
    if department:
        query = query.filter(Student.department == department)
    if semester:
        try:
            query = query.filter(Student.semester == int(semester))
        except ValueError:
            return jsonify({"error": "Semester filter must be an integer"}), 400
    if section:
        query = query.filter(Student.section == section.upper())

    sort_map = {
        "student_id": Student.student_id,
        "student_name": Student.student_name,
        "department": Student.department,
        "semester": Student.semester,
        "section": Student.section,
        "created_at": Student.created_at,
        "updated_at": Student.updated_at,
    }
    sort_col = sort_map.get(sort_by, Student.created_at)
    query = query.order_by(asc(sort_col) if sort_dir == "asc" else desc(sort_col))

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    # Distinct filter options from existing database records
    departments = [
        row[0]
        for row in db.session.query(Student.department).distinct().order_by(Student.department).all()
    ]
    semesters = [
        row[0]
        for row in db.session.query(Student.semester).distinct().order_by(Student.semester).all()
    ]
    sections = [
        row[0]
        for row in db.session.query(Student.section).distinct().order_by(Student.section).all()
    ]

    return (
        jsonify(
            {
                "students": [s.to_dict() for s in pagination.items],
                "pagination": {
                    "page": pagination.page,
                    "per_page": pagination.per_page,
                    "total": pagination.total,
                    "pages": pagination.pages,
                },
                "filters": {
                    "departments": departments,
                    "semesters": semesters,
                    "sections": sections,
                },
            }
        ),
        200,
    )


@students_bp.route("", methods=["POST"])
@login_required
def create_student():
    data = request.get_json(silent=True) or {}
    cleaned, errors = validate_student_payload(data, require_all_academic=True, require_final=False)
    if errors:
        return jsonify({"error": "Validation failed", "details": errors}), 400

    existing = Student.query.filter_by(student_id=cleaned["student_id"]).first()
    if existing:
        return (
            jsonify(
                {
                    "error": f"Student ID '{cleaned['student_id']}' already exists.",
                    "details": {"student_id": "Duplicate Student ID is not allowed."},
                }
            ),
            409,
        )

    student = Student(
        student_id=cleaned["student_id"],
        student_name=cleaned["student_name"],
        department=cleaned["department"],
        branch=cleaned["branch"],
        semester=cleaned["semester"],
        section=cleaned["section"],
    )
    db.session.add(student)
    db.session.flush()

    record = AcademicRecord(
        student_id=student.id,
        attendance=cleaned["attendance"],
        internal_marks=cleaned["internal_marks"],
        assignment_marks=cleaned["assignment_marks"],
        quiz_marks=cleaned["quiz_marks"],
        previous_marks=cleaned["previous_marks"],
        actual_final_marks=cleaned["actual_final_marks"],
        academic_session=cleaned["academic_session"],
    )
    db.session.add(record)

    # Optionally run prediction if an active trained model exists
    prediction_obj = None
    try:
        pred_result = predict_single(
            {
                "attendance": cleaned["attendance"],
                "internal_marks": cleaned["internal_marks"],
                "assignment_marks": cleaned["assignment_marks"],
                "quiz_marks": cleaned["quiz_marks"],
                "previous_marks": cleaned["previous_marks"],
            }
        )
        prediction_obj = Prediction(
            student_id=student.id,
            attendance=cleaned["attendance"],
            internal_marks=cleaned["internal_marks"],
            assignment_marks=cleaned["assignment_marks"],
            quiz_marks=cleaned["quiz_marks"],
            previous_marks=cleaned["previous_marks"],
            predicted_marks=pred_result["predicted_marks"],
            performance_category=pred_result["performance_category"],
            model_version=pred_result["model_version"],
            is_demo_prediction=pred_result["is_demo_prediction"],
        )
        db.session.add(prediction_obj)
    except ModelNotTrainedError:
        pass

    db.session.commit()
    return (
        jsonify(
            {
                "message": "Student record created successfully.",
                "student": student.to_dict(include_details=True),
            }
        ),
        201,
    )


@students_bp.route("/<int:student_pk>", methods=["GET"])
@login_required
def get_student(student_pk: int):
    student = db.session.get(Student, student_pk)
    if not student:
        return jsonify({"error": "Student not found"}), 404
    return jsonify({"student": student.to_dict(include_details=True)}), 200


@students_bp.route("/<int:student_pk>", methods=["PUT"])
@login_required
def update_student(student_pk: int):
    student = db.session.get(Student, student_pk)
    if not student:
        return jsonify({"error": "Student not found"}), 404

    data = request.get_json(silent=True) or {}
    cleaned, errors = validate_student_payload(data, require_all_academic=True, require_final=False)
    if errors:
        return jsonify({"error": "Validation failed", "details": errors}), 400

    duplicate = Student.query.filter(
        Student.student_id == cleaned["student_id"], Student.id != student_pk
    ).first()
    if duplicate:
        return (
            jsonify(
                {
                    "error": f"Student ID '{cleaned['student_id']}' is already assigned to another student.",
                    "details": {"student_id": "Duplicate Student ID"},
                }
            ),
            409,
        )

    student.student_id = cleaned["student_id"]
    student.student_name = cleaned["student_name"]
    student.department = cleaned["department"]
    student.branch = cleaned["branch"]
    student.semester = cleaned["semester"]
    student.section = cleaned["section"]

    latest_rec = student.latest_academic_record()
    if latest_rec:
        latest_rec.attendance = cleaned["attendance"]
        latest_rec.internal_marks = cleaned["internal_marks"]
        latest_rec.assignment_marks = cleaned["assignment_marks"]
        latest_rec.quiz_marks = cleaned["quiz_marks"]
        latest_rec.previous_marks = cleaned["previous_marks"]
        latest_rec.actual_final_marks = cleaned["actual_final_marks"]
        latest_rec.academic_session = cleaned["academic_session"]
    else:
        latest_rec = AcademicRecord(
            student_id=student.id,
            attendance=cleaned["attendance"],
            internal_marks=cleaned["internal_marks"],
            assignment_marks=cleaned["assignment_marks"],
            quiz_marks=cleaned["quiz_marks"],
            previous_marks=cleaned["previous_marks"],
            actual_final_marks=cleaned["actual_final_marks"],
            academic_session=cleaned["academic_session"],
        )
        db.session.add(latest_rec)

    # Refresh prediction if active model exists
    try:
        pred_result = predict_single(
            {
                "attendance": cleaned["attendance"],
                "internal_marks": cleaned["internal_marks"],
                "assignment_marks": cleaned["assignment_marks"],
                "quiz_marks": cleaned["quiz_marks"],
                "previous_marks": cleaned["previous_marks"],
            }
        )
        db.session.add(
            Prediction(
                student_id=student.id,
                attendance=cleaned["attendance"],
                internal_marks=cleaned["internal_marks"],
                assignment_marks=cleaned["assignment_marks"],
                quiz_marks=cleaned["quiz_marks"],
                previous_marks=cleaned["previous_marks"],
                predicted_marks=pred_result["predicted_marks"],
                performance_category=pred_result["performance_category"],
                model_version=pred_result["model_version"],
                is_demo_prediction=pred_result["is_demo_prediction"],
            )
        )
    except ModelNotTrainedError:
        pass

    db.session.commit()
    return (
        jsonify(
            {
                "message": "Student record updated successfully.",
                "student": student.to_dict(include_details=True),
            }
        ),
        200,
    )


@students_bp.route("/<int:student_pk>", methods=["DELETE"])
@login_required
def delete_student(student_pk: int):
    student = db.session.get(Student, student_pk)
    if not student:
        return jsonify({"error": "Student not found"}), 404

    db.session.delete(student)
    db.session.commit()
    return jsonify({"message": "Student record deleted successfully."}), 200

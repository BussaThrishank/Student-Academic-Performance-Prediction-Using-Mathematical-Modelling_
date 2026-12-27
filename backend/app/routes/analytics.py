from collections import defaultdict
from flask import Blueprint, jsonify, request
from flask_login import login_required

from ..ml.predictor import get_active_model_record
from ..models import Prediction, Student, UploadHistory
from ..utils.validators import get_performance_config

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


def _get_students_with_latest(department="", semester="", section=""):
    query = Student.query
    if department:
        query = query.filter(Student.department == department)
    if semester:
        try:
            query = query.filter(Student.semester == int(semester))
        except ValueError:
            pass
    if section:
        query = query.filter(Student.section == section.upper())
    return query.order_by(Student.student_id.asc()).all()


@analytics_bp.route("/overview", methods=["GET"])
@login_required
def overview():
    cfg = get_performance_config()
    passing_threshold = cfg["passing_threshold"]

    students = Student.query.order_by(Student.created_at.desc()).all()
    total_students = len(students)

    # Latest prediction per student for accurate class KPIs
    latest_preds = []
    for s in students:
        p = s.latest_prediction()
        if p is not None:
            latest_preds.append(p)

    # Fallback: if no student-linked predictions exist yet, include standalone predictions for KPI awareness?
    # Better: keep student-based metrics strictly on students when students exist, or latest_preds if non-empty.
    predicted_scores = [float(p.predicted_marks) for p in latest_preds]

    if predicted_scores:
        avg_pred = round(sum(predicted_scores) / len(predicted_scores), 2)
        high_pred = round(max(predicted_scores), 2)
        low_pred = round(min(predicted_scores), 2)
        pass_count = sum(1 for sc in predicted_scores if sc >= passing_threshold)
        support_count = sum(1 for sc in predicted_scores if sc < passing_threshold)
        pass_pct = round((pass_count / len(predicted_scores)) * 100, 1)
    else:
        avg_pred = None
        high_pred = None
        low_pred = None
        pass_count = 0
        support_count = 0
        pass_pct = 0.0

    active_model = get_active_model_record()
    recent_students = [s.to_dict() for s in students[:5]]
    recent_uploads = [
        u.to_dict()
        for u in UploadHistory.query.order_by(UploadHistory.upload_date.desc()).limit(5).all()
    ]
    recent_predictions = [
        p.to_dict()
        for p in Prediction.query.order_by(Prediction.created_at.desc()).limit(5).all()
    ]

    return (
        jsonify(
            {
                "kpis": {
                    "total_students": total_students,
                    "predicted_students": len(predicted_scores),
                    "average_predicted_marks": avg_pred,
                    "highest_predicted_marks": high_pred,
                    "lowest_predicted_marks": low_pred,
                    "students_predicted_to_pass": pass_count,
                    "students_requiring_support": support_count,
                    "pass_percentage": pass_pct,
                    "passing_threshold": passing_threshold,
                },
                "active_model": active_model.to_dict() if active_model else None,
                "recent_activity": {
                    "students": recent_students,
                    "uploads": recent_uploads,
                    "predictions": recent_predictions,
                },
            }
        ),
        200,
    )


@analytics_bp.route("/performance", methods=["GET"])
@login_required
def performance():
    department = request.args.get("department", "").strip()
    semester = request.args.get("semester", "").strip()
    section = request.args.get("section", "").strip()

    cfg = get_performance_config()
    passing_threshold = cfg["passing_threshold"]

    students = _get_students_with_latest(department, semester, section)

    predicted_by_student = []
    attendance_vs_predicted = []
    internal_vs_predicted = []
    support_needed = []
    group_map = defaultdict(list)

    for s in students:
        rec = s.latest_academic_record()
        pred = s.latest_prediction()
        if not pred:
            continue

        score = round(float(pred.predicted_marks), 2)
        att = round(float(rec.attendance), 2) if rec else round(float(pred.attendance), 2)
        internal = round(float(rec.internal_marks), 2) if rec else round(float(pred.internal_marks), 2)

        entry = {
            "id": s.id,
            "student_id": s.student_id,
            "student_name": s.student_name,
            "department": s.department,
            "semester": s.semester,
            "section": s.section,
            "attendance": att,
            "internal_marks": internal,
            "predicted_marks": score,
            "performance_category": pred.performance_category,
            "is_demo_prediction": pred.is_demo_prediction,
        }
        predicted_by_student.append(entry)
        attendance_vs_predicted.append(
            {
                "student_id": s.student_id,
                "student_name": s.student_name,
                "attendance": att,
                "predicted_marks": score,
                "category": pred.performance_category,
            }
        )
        internal_vs_predicted.append(
            {
                "student_id": s.student_id,
                "student_name": s.student_name,
                "internal_marks": internal,
                "predicted_marks": score,
                "category": pred.performance_category,
            }
        )

        if score < passing_threshold or pred.performance_category == "Needs Improvement":
            support_needed.append(entry)

        group_key = (s.semester, s.section)
        group_map[group_key].append(score)

    class_comparison = []
    for (sem, sec), scores in sorted(group_map.items()):
        pass_ct = sum(1 for sc in scores if sc >= passing_threshold)
        class_comparison.append(
            {
                "label": f"Sem {sem} - Sec {sec}",
                "semester": sem,
                "section": sec,
                "student_count": len(scores),
                "average_predicted": round(sum(scores) / len(scores), 2),
                "highest_predicted": round(max(scores), 2),
                "lowest_predicted": round(min(scores), 2),
                "pass_rate": round((pass_ct / len(scores)) * 100, 1),
            }
        )

    support_needed.sort(key=lambda x: x["predicted_marks"])

    return (
        jsonify(
            {
                "predicted_by_student": predicted_by_student,
                "attendance_vs_predicted": attendance_vs_predicted,
                "internal_vs_predicted": internal_vs_predicted,
                "support_needed_students": support_needed,
                "class_comparison": class_comparison,
                "passing_threshold": passing_threshold,
            }
        ),
        200,
    )


@analytics_bp.route("/distribution", methods=["GET"])
@login_required
def distribution():
    department = request.args.get("department", "").strip()
    semester = request.args.get("semester", "").strip()
    section = request.args.get("section", "").strip()

    students = _get_students_with_latest(department, semester, section)

    buckets = [
        {"range": "0–39", "min": 0, "max": 39.999, "count": 0},
        {"range": "40–54", "min": 40, "max": 54.999, "count": 0},
        {"range": "55–69", "min": 55, "max": 69.999, "count": 0},
        {"range": "70–84", "min": 70, "max": 84.999, "count": 0},
        {"range": "85–100", "min": 85, "max": 100.01, "count": 0},
    ]

    categories = {
        "Excellent": 0,
        "Good": 0,
        "Average": 0,
        "Needs Improvement": 0,
    }

    for s in students:
        pred = s.latest_prediction()
        if not pred:
            continue
        score = float(pred.predicted_marks)
        for b in buckets:
            if b["min"] <= score <= b["max"]:
                b["count"] += 1
                break
        if pred.performance_category in categories:
            categories[pred.performance_category] += 1
        else:
            categories[pred.performance_category] = 1

    category_distribution = [
        {"category": name, "count": count} for name, count in categories.items()
    ]

    return (
        jsonify(
            {
                "score_distribution": [{"range": b["range"], "count": b["count"]} for b in buckets],
                "category_distribution": category_distribution,
            }
        ),
        200,
    )

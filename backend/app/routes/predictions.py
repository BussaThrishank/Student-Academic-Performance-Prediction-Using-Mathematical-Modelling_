from flask import Blueprint, jsonify, request
from flask_login import login_required

from ..extensions import db
from ..ml.predictor import ModelNotTrainedError, predict_single
from ..models import AcademicRecord, Prediction, Student
from ..utils.validators import (
    classify_performance,
    get_performance_config,
    parse_float_range,
    save_performance_config,
)

predictions_bp = Blueprint("predictions", __name__, url_prefix="/api/predictions")


@predictions_bp.route("/settings", methods=["GET"])
@login_required
def get_settings():
    return jsonify({"config": get_performance_config()}), 200


@predictions_bp.route("/settings", methods=["PUT"])
@login_required
def update_settings():
    data = request.get_json(silent=True) or {}
    try:
        updated = save_performance_config(data)
    except (ValueError, TypeError) as exc:
        return jsonify({"error": str(exc)}), 400

    # Reclassify existing predictions in DB so dashboard & analytics stay consistent
    for pred in Prediction.query.all():
        pred.performance_category = classify_performance(pred.predicted_marks, updated)
    db.session.commit()

    return jsonify({"message": "Threshold settings updated.", "config": updated}), 200


@predictions_bp.route("/predict", methods=["POST"])
@login_required
def run_prediction():
    data = request.get_json(silent=True) or {}
    student_pk = data.get("student_id")
    allow_demo = bool(data.get("allow_demo", True))

    student = None
    if student_pk is not None and student_pk != "":
        try:
            student = db.session.get(Student, int(student_pk))
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid student_id"}), 400
        if not student:
            return jsonify({"error": "Selected student was not found"}), 404

    fields = [
        ("attendance", "Attendance"),
        ("internal_marks", "Internal marks"),
        ("assignment_marks", "Assignment marks"),
        ("quiz_marks", "Quiz marks"),
        ("previous_marks", "Previous marks"),
    ]
    cleaned = {}
    errors = {}
    for key, label in fields:
        val, err = parse_float_range(data.get(key), label, 0.0, 100.0, required=True)
        if err:
            errors[key] = err
        else:
            cleaned[key] = val

    if errors:
        return jsonify({"error": "Invalid input features", "details": errors}), 400

    try:
        result = predict_single(cleaned, allow_demo=allow_demo)
    except ModelNotTrainedError as exc:
        return jsonify({"error": str(exc), "code": "MODEL_NOT_READY"}), 400

    prediction = Prediction(
        student_id=student.id if student else None,
        attendance=cleaned["attendance"],
        internal_marks=cleaned["internal_marks"],
        assignment_marks=cleaned["assignment_marks"],
        quiz_marks=cleaned["quiz_marks"],
        previous_marks=cleaned["previous_marks"],
        predicted_marks=result["predicted_marks"],
        performance_category=result["performance_category"],
        model_version=result["model_version"],
        is_demo_prediction=result["is_demo_prediction"],
    )
    db.session.add(prediction)

    # Keep student's latest academic record synced if linked to a student and requested
    if student and data.get("update_academic_record"):
        rec = student.latest_academic_record()
        if rec:
            rec.attendance = cleaned["attendance"]
            rec.internal_marks = cleaned["internal_marks"]
            rec.assignment_marks = cleaned["assignment_marks"]
            rec.quiz_marks = cleaned["quiz_marks"]
            rec.previous_marks = cleaned["previous_marks"]
        else:
            db.session.add(
                AcademicRecord(
                    student_id=student.id,
                    attendance=cleaned["attendance"],
                    internal_marks=cleaned["internal_marks"],
                    assignment_marks=cleaned["assignment_marks"],
                    quiz_marks=cleaned["quiz_marks"],
                    previous_marks=cleaned["previous_marks"],
                )
            )

    db.session.commit()

    return (
        jsonify(
            {
                "message": "Prediction generated and saved.",
                "prediction": prediction.to_dict(),
                "details": result,
            }
        ),
        201,
    )


@predictions_bp.route("", methods=["GET"])
@login_required
def list_predictions():
    try:
        limit = min(200, max(1, int(request.args.get("limit", 50))))
    except ValueError:
        limit = 50
    preds = Prediction.query.order_by(Prediction.created_at.desc()).limit(limit).all()
    return jsonify({"predictions": [p.to_dict() for p in preds]}), 200


@predictions_bp.route("/<int:pred_id>", methods=["GET"])
@login_required
def get_prediction(pred_id: int):
    pred = db.session.get(Prediction, pred_id)
    if not pred:
        return jsonify({"error": "Prediction not found"}), 404
    return jsonify({"prediction": pred.to_dict()}), 200

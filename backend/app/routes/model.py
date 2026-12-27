from flask import Blueprint, current_app, jsonify, request
from flask_login import login_required

from ..extensions import db
from ..ml.dataset import (
    FEATURE_META,
    generate_synthetic_dataset,
    get_dataset_counts,
)
from ..ml.predictor import ModelNotTrainedError, get_active_model_record, predict_batch
from ..ml.trainer import train_regression_model
from ..models import ModelHistory, Prediction, Student

model_bp = Blueprint("model", __name__, url_prefix="/api/model")


@model_bp.route("/synthetic-dataset", methods=["POST"])
@login_required
def create_synthetic_dataset():
    data = request.get_json(silent=True) or {}
    try:
        n_samples = min(2000, max(30, int(data.get("n_samples", 240))))
        seed = int(data.get("seed", 42))
    except (TypeError, ValueError):
        return jsonify({"error": "n_samples and seed must be integers"}), 400

    count = generate_synthetic_dataset(n_samples=n_samples, seed=seed, replace=True)
    return (
        jsonify(
            {
                "message": f"Generated {count} reproducible synthetic demonstration training records.",
                "synthetic_records": count,
                "dataset_counts": get_dataset_counts(),
            }
        ),
        201,
    )


@model_bp.route("/train", methods=["POST"])
@login_required
def train_model():
    data = request.get_json(silent=True) or {}
    dataset_type = str(data.get("dataset_type", "historical")).strip().lower()
    generate_demo = bool(data.get("generate_demo", dataset_type == "synthetic"))
    try:
        demo_sample_size = min(2000, max(30, int(data.get("demo_sample_size", 240))))
        test_size = float(data.get("test_size", 0.2))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid training parameters"}), 400

    if not (0.1 <= test_size <= 0.4):
        return jsonify({"error": "test_size must be between 0.1 and 0.4"}), 400

    try:
        model_record = train_regression_model(
            dataset_type=dataset_type,
            model_store_dir=current_app.config["MODEL_STORE_DIR"],
            test_size=test_size,
            random_state=42,
            generate_demo_if_empty=generate_demo,
            demo_sample_size=demo_sample_size,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400

    return (
        jsonify(
            {
                "message": f"Multiple Linear Regression model trained ({model_record.model_version}).",
                "model": model_record.to_dict(),
                "dataset_counts": get_dataset_counts(),
            }
        ),
        201,
    )


@model_bp.route("/predict-all", methods=["POST"])
@login_required
def predict_all_students():
    """Run batch prediction for all existing students using the active trained model."""
    students = Student.query.all()
    if not students:
        return jsonify({"message": "No student records found to predict.", "predicted_count": 0}), 200

    rows = []
    target_students = []
    for s in students:
        rec = s.latest_academic_record()
        if rec:
            target_students.append((s, rec))
            rows.append(
                {
                    "attendance": rec.attendance,
                    "internal_marks": rec.internal_marks,
                    "assignment_marks": rec.assignment_marks,
                    "quiz_marks": rec.quiz_marks,
                    "previous_marks": rec.previous_marks,
                }
            )

    if not rows:
        return jsonify({"message": "No academic records found for students.", "predicted_count": 0}), 200

    try:
        preds = predict_batch(rows)
    except ModelNotTrainedError as exc:
        return jsonify({"error": str(exc)}), 400

    for (student, rec), p in zip(target_students, preds):
        db.session.add(
            Prediction(
                student_id=student.id,
                attendance=rec.attendance,
                internal_marks=rec.internal_marks,
                assignment_marks=rec.assignment_marks,
                quiz_marks=rec.quiz_marks,
                previous_marks=rec.previous_marks,
                predicted_marks=p["predicted_marks"],
                performance_category=p["performance_category"],
                model_version=p["model_version"],
                is_demo_prediction=p["is_demo_prediction"],
            )
        )
    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Generated predictions for {len(preds)} students.",
                "predicted_count": len(preds),
            }
        ),
        200,
    )


@model_bp.route("/status", methods=["GET"])
@login_required
def model_status():
    active = get_active_model_record()
    history = ModelHistory.query.order_by(ModelHistory.trained_at.desc()).limit(20).all()
    counts = get_dataset_counts()

    return (
        jsonify(
            {
                "has_active_model": active is not None,
                "is_demo_model": bool(active and active.dataset_type == "synthetic"),
                "active_model": active.to_dict() if active else None,
                "dataset_counts": counts,
                "history": [m.to_dict() for m in history],
            }
        ),
        200,
    )


@model_bp.route("/metrics", methods=["GET"])
@login_required
def model_metrics():
    active = get_active_model_record()
    if not active:
        return (
            jsonify(
                {
                    "has_active_model": False,
                    "error": "No trained model is currently active.",
                }
            ),
            404,
        )

    return (
        jsonify(
            {
                "has_active_model": True,
                "model_version": active.model_version,
                "algorithm": active.algorithm,
                "dataset_type": active.dataset_type,
                "is_demo_model": active.dataset_type == "synthetic",
                "training_records": active.training_records,
                "test_records": active.test_records,
                "metrics": {
                    "mae": round(float(active.mae), 4),
                    "mse": round(float(active.mse), 4),
                    "rmse": round(float(active.rmse), 4),
                    "r2_score": round(float(active.r2_score), 4),
                },
                "metric_explanations": {
                    "mae": "Mean Absolute Error: Average absolute difference in marks between predicted and actual final examination scores on the held-out test set.",
                    "mse": "Mean Squared Error: Average of squared prediction errors; penalizes larger errors more heavily.",
                    "rmse": "Root Mean Squared Error: Square root of MSE, expressed in the same marks unit (0–100) as final scores.",
                    "r2_score": "Coefficient of Determination (R²): Proportion of variance in actual final examination marks explained by the five academic input variables on the test set (closer to 1.0 indicates stronger linear fit; it is NOT a classification accuracy percentage).",
                },
                "trained_at": active.trained_at.isoformat() if active.trained_at else None,
            }
        ),
        200,
    )


@model_bp.route("/equation", methods=["GET"])
@login_required
def model_equation():
    active = get_active_model_record()
    if not active:
        return (
            jsonify(
                {
                    "has_active_model": False,
                    "error": "No trained model is currently active.",
                    "symbolic_equation": "Y = b0 + b1X1 + b2X2 + b3X3 + b4X4 + b5X5",
                    "variables": FEATURE_META,
                }
            ),
            404,
        )

    coefs = active.get_coefficients()
    b0 = round(float(active.intercept), 4)
    terms = [f"{b0:.4f}"]
    ordered_keys = [
        "attendance",
        "internal_marks",
        "assignment_marks",
        "quiz_marks",
        "previous_marks",
    ]
    for idx, key in enumerate(ordered_keys, start=1):
        val = float(coefs.get(key, {}).get("coefficient", 0.0))
        sign = "+" if val >= 0 else "-"
        terms.append(f"{sign} {abs(val):.4f}·X{idx}")

    formatted_equation = "Y = " + " ".join(terms)

    return (
        jsonify(
            {
                "has_active_model": True,
                "model_version": active.model_version,
                "dataset_type": active.dataset_type,
                "is_demo_model": active.dataset_type == "synthetic",
                "symbolic_equation": "Y = b0 + b1X1 + b2X2 + b3X3 + b4X4 + b5X5",
                "fitted_equation": formatted_equation,
                "intercept": b0,
                "coefficients": coefs,
                "variables": FEATURE_META,
                "target": {
                    "symbol": "Y",
                    "name": "Predicted Final Examination Marks",
                    "range": "0–100",
                    "description": "Estimated final exam marks computed from the fitted Multiple Linear Regression hyperplane, bounded to [0, 100].",
                },
            }
        ),
        200,
    )

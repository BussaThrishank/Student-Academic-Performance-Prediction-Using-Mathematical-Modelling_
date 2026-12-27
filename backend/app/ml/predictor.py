import io
from pathlib import Path
import joblib
import pandas as pd

from ..models import ModelHistory
from ..utils.validators import classify_performance, get_performance_config
from .dataset import FEATURE_COLUMNS


class ModelNotTrainedError(RuntimeError):
    """Raised when attempting prediction before any suitable model is trained."""


def get_active_model_record() -> ModelHistory | None:
    return ModelHistory.query.filter_by(is_active=True).order_by(ModelHistory.trained_at.desc()).first()


def load_active_artifact():
    record = get_active_model_record()
    if not record:
        raise ModelNotTrainedError(
            "No trained prediction model is active. Train a model in the Model Details page first."
        )
    model_path = Path(record.model_path)
    if model_path.exists():
        artifact = joblib.load(model_path)
        return record, artifact

    # Fallback: restore/load serialized artifact from permanent database blob after container restarts
    if record.model_blob:
        try:
            model_path.parent.mkdir(parents=True, exist_ok=True)
            model_path.write_bytes(record.model_blob)
        except OSError:
            pass
        artifact = joblib.load(io.BytesIO(record.model_blob))
        return record, artifact

    raise ModelNotTrainedError(
        f"Model artifact for version {record.model_version} could not be found. Please retrain the model."
    )


def predict_single(inputs: dict, allow_demo: bool = True) -> dict:
    """
    Predict final marks for a single feature dictionary using the active serialized model.
    Clamps prediction to [0, 100] and classifies performance category.
    """
    record, artifact = load_active_artifact()
    if record.dataset_type == "synthetic" and not allow_demo:
        raise ModelNotTrainedError(
            "Production predictions are disabled until a model is trained on historical student records."
        )

    pipeline = artifact["pipeline"]
    df = pd.DataFrame(
        [
            {
                "attendance": float(inputs["attendance"]),
                "internal_marks": float(inputs["internal_marks"]),
                "assignment_marks": float(inputs["assignment_marks"]),
                "quiz_marks": float(inputs["quiz_marks"]),
                "previous_marks": float(inputs["previous_marks"]),
            }
        ],
        columns=FEATURE_COLUMNS,
    )

    raw_pred = float(pipeline.predict(df)[0])
    clamped_pred = round(max(0.0, min(100.0, raw_pred)), 2)

    cfg = get_performance_config()
    category = classify_performance(clamped_pred, cfg)

    return {
        "predicted_marks": clamped_pred,
        "raw_predicted_marks": round(raw_pred, 2),
        "performance_category": category,
        "passing_threshold": cfg["passing_threshold"],
        "predicted_pass": clamped_pred >= cfg["passing_threshold"],
        "model_version": record.model_version,
        "dataset_type": record.dataset_type,
        "is_demo_prediction": record.dataset_type == "synthetic",
        "model_metrics": {
            "mae": round(float(record.mae), 4),
            "mse": round(float(record.mse), 4),
            "rmse": round(float(record.rmse), 4),
            "r2_score": round(float(record.r2_score), 4),
        },
    }


def predict_batch(rows: list[dict]) -> list[dict]:
    """Predict for a batch of input dictionaries using the active model."""
    record, artifact = load_active_artifact()
    if not rows:
        return []

    pipeline = artifact["pipeline"]
    df = pd.DataFrame(
        [
            {col: float(r[col]) for col in FEATURE_COLUMNS}
            for r in rows
        ],
        columns=FEATURE_COLUMNS,
    )
    preds = pipeline.predict(df)
    cfg = get_performance_config()

    results = []
    for raw_pred in preds:
        clamped = round(max(0.0, min(100.0, float(raw_pred))), 2)
        results.append(
            {
                "predicted_marks": clamped,
                "performance_category": classify_performance(clamped, cfg),
                "model_version": record.model_version,
                "is_demo_prediction": record.dataset_type == "synthetic",
            }
        )
    return results

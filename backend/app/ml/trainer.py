import json
import math
from datetime import datetime, timezone
from pathlib import Path
import joblib
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from ..extensions import db
from ..models import ModelHistory
from .dataset import (
    FEATURE_COLUMNS,
    FEATURE_META,
    TARGET_COLUMN,
    clean_training_dataframe,
    generate_synthetic_dataset,
    load_training_dataframe,
)

MIN_TRAINING_RECORDS = 15


def train_regression_model(
    dataset_type: str,
    model_store_dir: str,
    test_size: float = 0.2,
    random_state: int = 42,
    generate_demo_if_empty: bool = False,
    demo_sample_size: int = 240,
) -> ModelHistory:
    """
    Train Multiple Linear Regression model using a reproducible train-test split
    and an sklearn Pipeline (SimpleImputer fit strictly on X_train to prevent data leakage).
    """
    if dataset_type not in ("historical", "synthetic"):
        raise ValueError("dataset_type must be 'historical' or 'synthetic'")

    if dataset_type == "synthetic" and generate_demo_if_empty:
        existing = load_training_dataframe("synthetic")
        if existing.empty:
            generate_synthetic_dataset(n_samples=demo_sample_size, seed=random_state, replace=True)

    raw_df = load_training_dataframe(dataset_type)
    df = clean_training_dataframe(raw_df)

    if len(df) < MIN_TRAINING_RECORDS:
        if dataset_type == "historical":
            raise ValueError(
                f"Insufficient historical records ({len(df)} found). "
                f"At least {MIN_TRAINING_RECORDS} historical records with final_marks are required to train a reliable model."
            )
        raise ValueError(
            f"Insufficient synthetic records ({len(df)} found). Generate the synthetic dataset first."
        )

    X = df[FEATURE_COLUMNS]
    y = df[TARGET_COLUMN]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=test_size, random_state=random_state
    )

    # Fit imputer strictly on training split inside Pipeline to prevent data leakage
    pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("regressor", LinearRegression()),
        ]
    )
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    mae = float(mean_absolute_error(y_test, y_pred))
    mse = float(mean_squared_error(y_test, y_pred))
    rmse = float(math.sqrt(mse))
    r2 = float(r2_score(y_test, y_pred))

    regressor: LinearRegression = pipeline.named_steps["regressor"]
    intercept = float(regressor.intercept_)
    coefs = [float(c) for c in regressor.coef_]

    coefficients_dict = {}
    for idx, meta in enumerate(FEATURE_META):
        coefficients_dict[meta["key"]] = {
            "symbol": meta["symbol"],
            "beta": f"b{idx + 1}",
            "name": meta["name"],
            "coefficient": round(coefs[idx], 6),
        }

    # Build unique version tag
    now = datetime.now(timezone.utc)
    prefix = "demo" if dataset_type == "synthetic" else "prod"
    existing_count = ModelHistory.query.count() + 1
    model_version = f"mlr-{prefix}-v{existing_count}-{now.strftime('%Y%m%d%H%M%S')}"

    store_path = Path(model_store_dir)
    store_path.mkdir(parents=True, exist_ok=True)
    model_file = store_path / f"{model_version}.joblib"

    artifact = {
        "pipeline": pipeline,
        "features": FEATURE_COLUMNS,
        "model_version": model_version,
        "dataset_type": dataset_type,
        "trained_at": now.isoformat(),
    }
    joblib.dump(artifact, model_file)
    model_blob = model_file.read_bytes()

    # Deactivate prior models and save new active model
    ModelHistory.query.update({ModelHistory.is_active: False})

    history = ModelHistory(
        model_version=model_version,
        algorithm="Multiple Linear Regression",
        dataset_type=dataset_type,
        training_records=int(len(X_train)),
        test_records=int(len(X_test)),
        mae=mae,
        mse=mse,
        rmse=rmse,
        r2_score=r2,
        intercept=intercept,
        coefficients_json=json.dumps(coefficients_dict),
        model_path=str(model_file),
        model_blob=model_blob,
        is_active=True,
    )
    db.session.add(history)
    db.session.commit()
    return history

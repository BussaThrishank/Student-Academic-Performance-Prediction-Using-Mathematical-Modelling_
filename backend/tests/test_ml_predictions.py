import io


def test_ml_training_equation_and_prediction(auth_client):
    # Prediction blocked before training
    blocked = auth_client.post(
        "/api/predictions/predict",
        json={
            "attendance": 85,
            "internal_marks": 75,
            "assignment_marks": 80,
            "quiz_marks": 78,
            "previous_marks": 72,
        },
    )
    assert blocked.status_code == 400

    # Train synthetic demo model
    train_res = auth_client.post(
        "/api/model/train",
        json={"dataset_type": "synthetic", "generate_demo": True, "demo_sample_size": 120},
    )
    assert train_res.status_code == 201
    model_data = train_res.get_json()["model"]
    assert model_data["is_demo_model"] is True
    assert model_data["training_records"] == 96
    assert model_data["test_records"] == 24
    assert model_data["r2_score"] > 0.5

    # Check equation and metrics endpoints
    eq_res = auth_client.get("/api/model/equation")
    assert eq_res.status_code == 200
    assert "Y =" in eq_res.get_json()["fitted_equation"]

    met_res = auth_client.get("/api/model/metrics")
    assert met_res.status_code == 200
    assert "mae" in met_res.get_json()["metrics"]

    # Individual prediction succeeds and stays in [0, 100]
    pred_res = auth_client.post(
        "/api/predictions/predict",
        json={
            "attendance": 92,
            "internal_marks": 84,
            "assignment_marks": 88,
            "quiz_marks": 85,
            "previous_marks": 81,
        },
    )
    assert pred_res.status_code == 201
    pred_json = pred_res.get_json()
    score = pred_json["details"]["predicted_marks"]
    assert 0 <= score <= 100
    assert pred_json["details"]["is_demo_prediction"] is True

    # Historical training dataset upload and historical model training
    rows = [
        "student_id,student_name,department,branch,semester,section,attendance,internal_marks,assignment_marks,quiz_marks,previous_marks,final_marks"
    ]
    for i in range(25):
        att = 60 + (i % 40)
        internal = 50 + (i * 2) % 45
        assign = 55 + (i * 3) % 40
        quiz = 48 + (i * 2) % 45
        prev = 52 + (i % 42)
        final = round(min(100, 0.15 * att + 0.35 * internal + 0.2 * assign + 0.1 * quiz + 0.2 * prev), 2)
        rows.append(f"H{i+1:03d},Hist {i+1},CSE,CSE,4,A,{att},{internal},{assign},{quiz},{prev},{final}")

    csv_bytes = "\n".join(rows).encode("utf-8")
    up_res = auth_client.post(
        "/api/uploads",
        data={"upload_type": "training", "file": (io.BytesIO(csv_bytes), "historical.csv")},
        content_type="multipart/form-data",
    )
    assert up_res.status_code == 201

    hist_train = auth_client.post("/api/model/train", json={"dataset_type": "historical"})
    assert hist_train.status_code == 201
    assert hist_train.get_json()["model"]["is_demo_model"] is False

    # Verify model survives ephemeral disk loss via DB model_blob
    from pathlib import Path
    from app.models import ModelHistory
    active = ModelHistory.query.filter_by(is_active=True).first()
    Path(active.model_path).unlink(missing_ok=True)
    blob_pred = auth_client.post(
        "/api/predictions/predict",
        json={
            "attendance": 85,
            "internal_marks": 80,
            "assignment_marks": 82,
            "quiz_marks": 78,
            "previous_marks": 76,
        },
    )
    assert blob_pred.status_code == 201

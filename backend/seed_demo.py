"""
Idempotent demo data seeder for deployment and local showcase.
Populates reproducible synthetic training data, trains the DEMO Multiple Linear Regression
model, and imports the 25 sample students from sample_data/sample_students.csv with predictions.

NOTE: Never creates a default lecturer account or hardcoded password;
first-time lecturer setup remains required on first visit.
"""

from pathlib import Path
import pandas as pd

from app import create_app
from app.extensions import db
from app.ml.dataset import generate_synthetic_dataset
from app.ml.predictor import predict_batch
from app.ml.trainer import train_regression_model
from app.models import AcademicRecord, ModelHistory, Prediction, Student, UploadHistory


def seed_demo_data(app=None, force: bool = False) -> dict:
    owns_app = app is None
    if owns_app:
        app = create_app()

    with app.app_context():
        existing_models = ModelHistory.query.count()
        existing_students = Student.query.count()

        if not force and (existing_models > 0 or existing_students > 0):
            return {
                "seeded": False,
                "reason": "Database already contains model or student records.",
            }

        # 1. Generate synthetic training dataset (kept separate in training_records) & train DEMO MODEL
        synth_count = generate_synthetic_dataset(n_samples=240, seed=42, replace=True)
        model_rec = train_regression_model(
            dataset_type="synthetic",
            model_store_dir=app.config["MODEL_STORE_DIR"],
            test_size=0.2,
            random_state=42,
            generate_demo_if_empty=False,
        )

        # 2. Load sample_data/sample_students.csv if present and no students exist yet
        repo_root = Path(__file__).resolve().parent.parent
        sample_csv = repo_root / "sample_data" / "sample_students.csv"
        imported_count = 0

        if sample_csv.exists() and Student.query.count() == 0:
            df = pd.read_csv(sample_csv)
            rows = df.to_dict(orient="records")
            preds = predict_batch(rows)

            for r, p in zip(rows, preds):
                student = Student(
                    student_id=str(r["student_id"]).strip(),
                    student_name=str(r["student_name"]).strip(),
                    department=str(r["department"]).strip(),
                    branch=str(r["branch"]).strip(),
                    semester=int(r["semester"]),
                    section=str(r["section"]).strip().upper(),
                )
                db.session.add(student)
                db.session.flush()

                db.session.add(
                    AcademicRecord(
                        student_id=student.id,
                        attendance=float(r["attendance"]),
                        internal_marks=float(r["internal_marks"]),
                        assignment_marks=float(r["assignment_marks"]),
                        quiz_marks=float(r["quiz_marks"]),
                        previous_marks=float(r["previous_marks"]),
                        actual_final_marks=None,
                        academic_session="2026-27",
                    )
                )
                db.session.add(
                    Prediction(
                        student_id=student.id,
                        attendance=float(r["attendance"]),
                        internal_marks=float(r["internal_marks"]),
                        assignment_marks=float(r["assignment_marks"]),
                        quiz_marks=float(r["quiz_marks"]),
                        previous_marks=float(r["previous_marks"]),
                        predicted_marks=p["predicted_marks"],
                        performance_category=p["performance_category"],
                        model_version=p["model_version"],
                        is_demo_prediction=p["is_demo_prediction"],
                    )
                )
                imported_count += 1

            db.session.add(
                UploadHistory(
                    filename="sample_students.csv (Demo Seed)",
                    upload_type="students",
                    total_rows=imported_count,
                    successful_rows=imported_count,
                    failed_rows=0,
                )
            )
            db.session.commit()

        return {
            "seeded": True,
            "synthetic_training_records": synth_count,
            "model_version": model_rec.model_version,
            "students_imported": imported_count,
        }


if __name__ == "__main__":
    result = seed_demo_data()
    print(result)

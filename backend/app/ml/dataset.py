import numpy as np
import pandas as pd
from ..extensions import db
from ..models import AcademicRecord, TrainingRecord

FEATURE_COLUMNS = [
    "attendance",
    "internal_marks",
    "assignment_marks",
    "quiz_marks",
    "previous_marks",
]
TARGET_COLUMN = "actual_final_marks"

FEATURE_META = [
    {
        "symbol": "X1",
        "key": "attendance",
        "name": "Attendance Percentage",
        "unit": "%",
        "range": "0–100",
        "description": "Percentage of scheduled classes attended during the semester.",
    },
    {
        "symbol": "X2",
        "key": "internal_marks",
        "name": "Internal Examination Marks",
        "unit": "marks",
        "range": "0–100",
        "description": "Marks scored in mid-term / internal college examinations (normalized to 100).",
    },
    {
        "symbol": "X3",
        "key": "assignment_marks",
        "name": "Assignment Marks",
        "unit": "marks",
        "range": "0–100",
        "description": "Continuous evaluation score from coursework and lab/written assignments.",
    },
    {
        "symbol": "X4",
        "key": "quiz_marks",
        "name": "Quiz Marks",
        "unit": "marks",
        "range": "0–100",
        "description": "Aggregate score across periodic class quizzes and objective tests.",
    },
    {
        "symbol": "X5",
        "key": "previous_marks",
        "name": "Previous Examination Marks",
        "unit": "marks",
        "range": "0–100",
        "description": "Prior semester overall examination percentage reflecting baseline academic standing.",
    },
]


def generate_synthetic_dataset(n_samples: int = 240, seed: int = 42, replace: bool = True) -> int:
    """
    Generate a reproducible synthetic training dataset with realistic academic correlations.
    Clearly tagged as source_type='synthetic' and kept separate from real student records.
    """
    rng = np.random.default_rng(seed)

    if replace:
        TrainingRecord.query.filter_by(source_type="synthetic").delete()
        db.session.commit()

    # Latent academic consistency and diligence factors
    aptitude = rng.normal(loc=65.0, scale=14.0, size=n_samples)
    diligence = rng.normal(loc=0.0, scale=8.0, size=n_samples)

    attendance = np.clip(70.0 + 0.25 * (aptitude - 65.0) + diligence * 1.1 + rng.normal(0, 6.5, n_samples), 35.0, 100.0)
    internal_marks = np.clip(aptitude + 0.25 * diligence + rng.normal(0, 7.0, n_samples), 15.0, 100.0)
    assignment_marks = np.clip(aptitude + 5.0 + 0.45 * diligence + rng.normal(0, 6.0, n_samples), 20.0, 100.0)
    quiz_marks = np.clip(aptitude - 2.0 + 0.30 * diligence + rng.normal(0, 8.0, n_samples), 10.0, 100.0)
    previous_marks = np.clip(aptitude * 0.95 + 2.5 + rng.normal(0, 8.5, n_samples), 20.0, 100.0)

    # Underlying realistic linear relationship + irreducible exam variance
    raw_final = (
        4.5
        + 0.14 * attendance
        + 0.34 * internal_marks
        + 0.16 * assignment_marks
        + 0.12 * quiz_marks
        + 0.20 * previous_marks
        + rng.normal(0, 4.2, n_samples)
    )
    actual_final_marks = np.clip(raw_final, 0.0, 100.0)

    departments = ["Computer Science", "Electronics", "Mechanical", "Information Technology"]
    records = []
    for i in range(n_samples):
        records.append(
            TrainingRecord(
                source_student_id=f"SYNTH-{i + 1:04d}",
                student_name=f"Synthetic Sample {i + 1}",
                department=departments[i % len(departments)],
                attendance=round(float(attendance[i]), 2),
                internal_marks=round(float(internal_marks[i]), 2),
                assignment_marks=round(float(assignment_marks[i]), 2),
                quiz_marks=round(float(quiz_marks[i]), 2),
                previous_marks=round(float(previous_marks[i]), 2),
                actual_final_marks=round(float(actual_final_marks[i]), 2),
                source_type="synthetic",
            )
        )

    db.session.bulk_save_objects(records)
    db.session.commit()
    return len(records)


def load_training_dataframe(dataset_type: str = "historical") -> pd.DataFrame:
    """
    Load training data from separate training_records (and completed academic_records for historical).
    """
    rows = []
    if dataset_type == "synthetic":
        tr_rows = TrainingRecord.query.filter_by(source_type="synthetic").all()
        for r in tr_rows:
            rows.append(
                {
                    "attendance": r.attendance,
                    "internal_marks": r.internal_marks,
                    "assignment_marks": r.assignment_marks,
                    "quiz_marks": r.quiz_marks,
                    "previous_marks": r.previous_marks,
                    "actual_final_marks": r.actual_final_marks,
                }
            )
    elif dataset_type == "historical":
        tr_rows = TrainingRecord.query.filter_by(source_type="historical").all()
        for r in tr_rows:
            rows.append(
                {
                    "attendance": r.attendance,
                    "internal_marks": r.internal_marks,
                    "assignment_marks": r.assignment_marks,
                    "quiz_marks": r.quiz_marks,
                    "previous_marks": r.previous_marks,
                    "actual_final_marks": r.actual_final_marks,
                }
            )
        # Also include completed student academic records that have actual_final_marks
        completed = AcademicRecord.query.filter(
            AcademicRecord.actual_final_marks.isnot(None)
        ).all()
        for r in completed:
            rows.append(
                {
                    "attendance": r.attendance,
                    "internal_marks": r.internal_marks,
                    "assignment_marks": r.assignment_marks,
                    "quiz_marks": r.quiz_marks,
                    "previous_marks": r.previous_marks,
                    "actual_final_marks": r.actual_final_marks,
                }
            )
    else:
        raise ValueError("dataset_type must be 'historical' or 'synthetic'")

    return pd.DataFrame(rows, columns=FEATURE_COLUMNS + [TARGET_COLUMN])


def clean_training_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """Clean numeric columns, enforce [0, 100] bounds, and drop rows with missing target."""
    if df.empty:
        return df

    cleaned = df.copy()
    for col in FEATURE_COLUMNS + [TARGET_COLUMN]:
        cleaned[col] = pd.to_numeric(cleaned[col], errors="coerce")

    # Target cannot be imputed
    cleaned = cleaned.dropna(subset=[TARGET_COLUMN])

    # Drop rows where all features are missing
    cleaned = cleaned.dropna(subset=FEATURE_COLUMNS, how="all")

    # Enforce valid academic score bounds
    for col in FEATURE_COLUMNS + [TARGET_COLUMN]:
        cleaned = cleaned[(cleaned[col].isna()) | ((cleaned[col] >= 0.0) & (cleaned[col] <= 100.0))]

    cleaned = cleaned.reset_index(drop=True)
    return cleaned


def get_dataset_counts() -> dict:
    synthetic_count = TrainingRecord.query.filter_by(source_type="synthetic").count()
    historical_training_count = TrainingRecord.query.filter_by(source_type="historical").count()
    completed_student_count = AcademicRecord.query.filter(
        AcademicRecord.actual_final_marks.isnot(None)
    ).count()
    return {
        "synthetic_records": synthetic_count,
        "historical_records": historical_training_count + completed_student_count,
        "historical_uploaded_records": historical_training_count,
        "completed_student_records": completed_student_count,
    }

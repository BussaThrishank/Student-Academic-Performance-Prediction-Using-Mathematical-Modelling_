import io
import json
import uuid
from pathlib import Path

import pandas as pd
from flask import Blueprint, Response, current_app, jsonify, request
from flask_login import login_required
from werkzeug.utils import secure_filename

from ..extensions import db
from ..ml.predictor import ModelNotTrainedError, predict_batch
from ..models import AcademicRecord, Prediction, Student, TrainingRecord, UploadHistory
from ..utils.validators import validate_student_payload

uploads_bp = Blueprint("uploads", __name__, url_prefix="/api/uploads")

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}
REQUIRED_BASE_COLUMNS = [
    "student_id",
    "student_name",
    "department",
    "branch",
    "semester",
    "section",
    "attendance",
    "internal_marks",
    "assignment_marks",
    "quiz_marks",
    "previous_marks",
]
ALL_TEMPLATE_COLUMNS = REQUIRED_BASE_COLUMNS + ["final_marks"]


def _read_tabular_file(file_storage) -> tuple[pd.DataFrame | None, str | None, str]:
    filename = secure_filename(file_storage.filename or "")
    if not filename:
        return None, "A valid filename is required.", ""

    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        return (
            None,
            f"Unsupported file format '{ext}'. Only .csv and .xlsx files are permitted.",
            filename,
        )

    raw_bytes = file_storage.read()
    if not raw_bytes:
        return None, "The uploaded file is empty.", filename

    max_bytes = current_app.config["MAX_CONTENT_LENGTH"]
    if len(raw_bytes) > max_bytes:
        return (
            None,
            f"File exceeds maximum allowed upload limit of {current_app.config['MAX_UPLOAD_SIZE_MB']} MB.",
            filename,
        )

    try:
        if ext == ".csv":
            df = pd.read_csv(io.BytesIO(raw_bytes), dtype=object)
        else:
            df = pd.read_excel(io.BytesIO(raw_bytes), engine="openpyxl", dtype=object)
    except Exception as exc:
        return None, f"Failed to parse {ext} file: {exc}", filename

    # Normalize column headers
    df.columns = [str(c).strip().lower() for c in df.columns]
    return df, None, filename


def _validate_upload_dataframe(df: pd.DataFrame, upload_type: str) -> dict:
    expected = list(REQUIRED_BASE_COLUMNS)
    if upload_type == "training":
        expected.append("final_marks")

    missing_cols = [col for col in expected if col not in df.columns]
    if missing_cols:
        return {
            "column_error": f"Missing required columns: {', '.join(missing_cols)}",
            "missing_columns": missing_cols,
            "total_rows": int(len(df)),
            "valid_rows": [],
            "errors": [],
            "preview_rows": [],
        }

    existing_student_ids = set()
    if upload_type == "students":
        existing_student_ids = {row[0] for row in db.session.query(Student.student_id).all()}

    seen_in_file = set()
    valid_rows = []
    row_errors = []
    preview_rows = []

    for idx, row in df.iterrows():
        row_num = int(idx) + 2  # +2 accounts for 1-based header row
        raw_dict = {}
        for col in ALL_TEMPLATE_COLUMNS:
            val = row.get(col) if col in df.columns else None
            if pd.isna(val):
                raw_dict[col] = None
            else:
                raw_dict[col] = val

        cleaned, errors = validate_student_payload(
            raw_dict,
            require_all_academic=True,
            require_final=(upload_type == "training"),
        )

        sid = cleaned.get("student_id")
        if sid:
            if sid in seen_in_file:
                errors["student_id"] = f"Duplicate Student ID '{sid}' within uploaded file."
            elif upload_type == "students" and sid in existing_student_ids:
                errors["student_id"] = f"Student ID '{sid}' already exists in database."
            else:
                seen_in_file.add(sid)

        if errors:
            row_errors.append(
                {
                    "row": row_num,
                    "student_id": raw_dict.get("student_id") or "",
                    "student_name": raw_dict.get("student_name") or "",
                    "errors": errors,
                }
            )
            preview_rows.append(
                {
                    "row": row_num,
                    "status": "invalid",
                    "data": raw_dict,
                    "errors": errors,
                }
            )
        else:
            valid_rows.append(cleaned)
            preview_rows.append(
                {
                    "row": row_num,
                    "status": "valid",
                    "data": cleaned,
                    "errors": {},
                }
            )

    return {
        "column_error": None,
        "missing_columns": [],
        "total_rows": int(len(df)),
        "valid_count": len(valid_rows),
        "error_count": len(row_errors),
        "valid_rows": valid_rows,
        "errors": row_errors,
        "preview_rows": preview_rows[:100],
    }


def _commit_valid_rows(valid_rows: list[dict], upload_type: str, filename: str, total_rows: int, failed_rows: int):
    if upload_type == "training":
        objs = [
            TrainingRecord(
                source_student_id=r["student_id"],
                student_name=r["student_name"],
                department=r["department"],
                attendance=r["attendance"],
                internal_marks=r["internal_marks"],
                assignment_marks=r["assignment_marks"],
                quiz_marks=r["quiz_marks"],
                previous_marks=r["previous_marks"],
                actual_final_marks=r["actual_final_marks"],
                source_type="historical",
            )
            for r in valid_rows
        ]
        db.session.bulk_save_objects(objs)
    else:
        # Insert students & academic records, and run predictions if an active model exists
        try:
            batch_preds = predict_batch(valid_rows)
        except ModelNotTrainedError:
            batch_preds = None

        for idx, r in enumerate(valid_rows):
            student = Student(
                student_id=r["student_id"],
                student_name=r["student_name"],
                department=r["department"],
                branch=r["branch"],
                semester=r["semester"],
                section=r["section"],
            )
            db.session.add(student)
            db.session.flush()

            db.session.add(
                AcademicRecord(
                    student_id=student.id,
                    attendance=r["attendance"],
                    internal_marks=r["internal_marks"],
                    assignment_marks=r["assignment_marks"],
                    quiz_marks=r["quiz_marks"],
                    previous_marks=r["previous_marks"],
                    actual_final_marks=r["actual_final_marks"],
                    academic_session=r["academic_session"],
                )
            )
            if batch_preds is not None:
                p = batch_preds[idx]
                db.session.add(
                    Prediction(
                        student_id=student.id,
                        attendance=r["attendance"],
                        internal_marks=r["internal_marks"],
                        assignment_marks=r["assignment_marks"],
                        quiz_marks=r["quiz_marks"],
                        previous_marks=r["previous_marks"],
                        predicted_marks=p["predicted_marks"],
                        performance_category=p["performance_category"],
                        model_version=p["model_version"],
                        is_demo_prediction=p["is_demo_prediction"],
                    )
                )

    history = UploadHistory(
        filename=filename,
        upload_type=upload_type,
        total_rows=total_rows,
        successful_rows=len(valid_rows),
        failed_rows=failed_rows,
    )
    db.session.add(history)
    db.session.commit()
    return history


@uploads_bp.route("/template", methods=["GET"])
@login_required
def download_template():
    fmt = request.args.get("format", "csv").strip().lower()
    sample_rows = [
        {
            "student_id": "CS2401",
            "student_name": "Aarav Sharma",
            "department": "Computer Science",
            "branch": "CSE",
            "semester": 4,
            "section": "A",
            "attendance": 88.5,
            "internal_marks": 78.0,
            "assignment_marks": 84.0,
            "quiz_marks": 80.0,
            "previous_marks": 76.5,
            "final_marks": "",
        },
        {
            "student_id": "CS2402",
            "student_name": "Priya Nair",
            "department": "Computer Science",
            "branch": "CSE",
            "semester": 4,
            "section": "A",
            "attendance": 64.0,
            "internal_marks": 52.0,
            "assignment_marks": 60.0,
            "quiz_marks": 55.0,
            "previous_marks": 58.0,
            "final_marks": "",
        },
    ]
    df = pd.DataFrame(sample_rows, columns=ALL_TEMPLATE_COLUMNS)

    if fmt == "xlsx":
        buf = io.BytesIO()
        with pd.ExcelWriter(buf, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="Students")
        buf.seek(0)
        return Response(
            buf.getvalue(),
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": "attachment; filename=student_upload_template.xlsx"
            },
        )

    csv_text = df.to_csv(index=False)
    return Response(
        csv_text,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=student_upload_template.csv"},
    )


@uploads_bp.route("/preview", methods=["POST"])
@login_required
def preview_upload():
    if "file" not in request.files:
        return jsonify({"error": "No file part provided"}), 400

    upload_type = request.form.get("upload_type", "students").strip().lower()
    if upload_type not in ("students", "training"):
        return jsonify({"error": "upload_type must be 'students' or 'training'"}), 400

    df, err, filename = _read_tabular_file(request.files["file"])
    if err:
        return jsonify({"error": err}), 400

    validation = _validate_upload_dataframe(df, upload_type)
    if validation["column_error"]:
        return jsonify({"error": validation["column_error"], "details": validation}), 400

    # Save validated staging data securely outside webroot
    token = str(uuid.uuid4())
    store_dir = Path(current_app.config["UPLOAD_STORE_DIR"])
    store_dir.mkdir(parents=True, exist_ok=True)
    staging_path = store_dir / f"{token}.json"
    staging_payload = {
        "filename": filename,
        "upload_type": upload_type,
        "total_rows": validation["total_rows"],
        "valid_rows": validation["valid_rows"],
        "error_count": validation["error_count"],
    }
    staging_path.write_text(json.dumps(staging_payload), encoding="utf-8")

    return (
        jsonify(
            {
                "upload_token": token,
                "filename": filename,
                "upload_type": upload_type,
                "total_rows": validation["total_rows"],
                "valid_count": validation["valid_count"],
                "error_count": validation["error_count"],
                "errors": validation["errors"],
                "preview_rows": validation["preview_rows"],
            }
        ),
        200,
    )


@uploads_bp.route("", methods=["POST"])
@login_required
def confirm_or_upload():
    # Case 1: Confirming a previously previewed upload via JSON token
    if request.is_json:
        data = request.get_json(silent=True) or {}
        token = str(data.get("upload_token", "")).strip()
        if not token:
            return jsonify({"error": "upload_token is required"}), 400
        # Prevent path traversal
        try:
            uuid.UUID(token)
        except ValueError:
            return jsonify({"error": "Invalid upload_token"}), 400

        staging_path = Path(current_app.config["UPLOAD_STORE_DIR"]) / f"{token}.json"
        if not staging_path.exists():
            return jsonify({"error": "Staging upload session expired or not found"}), 404

        payload = json.loads(staging_path.read_text(encoding="utf-8"))
        valid_rows = payload.get("valid_rows", [])
        if not valid_rows:
            staging_path.unlink(missing_ok=True)
            return jsonify({"error": "No valid rows to import."}), 400

        # Re-verify against current DB state before committing
        if payload["upload_type"] == "students":
            existing_ids = {r[0] for r in db.session.query(Student.student_id).all()}
            filtered = [r for r in valid_rows if r["student_id"] not in existing_ids]
            skipped_dups = len(valid_rows) - len(filtered)
            valid_rows = filtered
            failed_rows = payload["error_count"] + skipped_dups
        else:
            failed_rows = payload["error_count"]

        if not valid_rows:
            staging_path.unlink(missing_ok=True)
            return jsonify({"error": "All valid rows were already imported or duplicated."}), 409

        history = _commit_valid_rows(
            valid_rows,
            payload["upload_type"],
            payload["filename"],
            payload["total_rows"],
            failed_rows,
        )
        staging_path.unlink(missing_ok=True)
        return (
            jsonify(
                {
                    "message": f"Successfully imported {history.successful_rows} records.",
                    "summary": history.to_dict(),
                }
            ),
            201,
        )

    # Case 2: Direct multipart file upload
    if "file" not in request.files:
        return jsonify({"error": "No file part or upload_token provided"}), 400

    upload_type = request.form.get("upload_type", "students").strip().lower()
    if upload_type not in ("students", "training"):
        return jsonify({"error": "upload_type must be 'students' or 'training'"}), 400

    df, err, filename = _read_tabular_file(request.files["file"])
    if err:
        return jsonify({"error": err}), 400

    validation = _validate_upload_dataframe(df, upload_type)
    if validation["column_error"]:
        return jsonify({"error": validation["column_error"], "details": validation}), 400

    if validation["valid_count"] == 0:
        history = UploadHistory(
            filename=filename,
            upload_type=upload_type,
            total_rows=validation["total_rows"],
            successful_rows=0,
            failed_rows=validation["error_count"],
        )
        db.session.add(history)
        db.session.commit()
        return (
            jsonify(
                {
                    "error": "No valid rows found in file.",
                    "summary": history.to_dict(),
                    "errors": validation["errors"],
                }
            ),
            400,
        )

    history = _commit_valid_rows(
        validation["valid_rows"],
        upload_type,
        filename,
        validation["total_rows"],
        validation["error_count"],
    )
    return (
        jsonify(
            {
                "message": f"Imported {history.successful_rows} of {history.total_rows} records.",
                "summary": history.to_dict(),
                "errors": validation["errors"],
            }
        ),
        201,
    )


@uploads_bp.route("/history", methods=["GET"])
@login_required
def upload_history():
    records = UploadHistory.query.order_by(UploadHistory.upload_date.desc()).limit(50).all()
    return jsonify({"history": [r.to_dict() for r in records]}), 200

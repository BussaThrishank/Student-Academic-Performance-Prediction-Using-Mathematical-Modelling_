import json
from datetime import datetime, timezone
from flask_login import UserMixin
from .extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class Lecturer(UserMixin, db.Model):
    __tablename__ = "lecturers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="lecturer")  # 'head' or 'lecturer'
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Student(db.Model):
    __tablename__ = "students"

    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.String(50), unique=True, nullable=False, index=True)
    student_name = db.Column(db.String(150), nullable=False, index=True)
    department = db.Column(db.String(100), nullable=False, index=True)
    branch = db.Column(db.String(100), nullable=False)
    semester = db.Column(db.Integer, nullable=False, index=True)
    section = db.Column(db.String(20), nullable=False, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    academic_records = db.relationship(
        "AcademicRecord",
        backref="student",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="AcademicRecord.created_at.desc()",
    )
    predictions = db.relationship(
        "Prediction",
        backref="student",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="Prediction.created_at.desc()",
    )

    def latest_academic_record(self):
        return self.academic_records[0] if self.academic_records else None

    def latest_prediction(self):
        return self.predictions[0] if self.predictions else None

    def to_dict(self, include_details=False):
        latest_record = self.latest_academic_record()
        latest_pred = self.latest_prediction()
        data = {
            "id": self.id,
            "student_id": self.student_id,
            "student_name": self.student_name,
            "department": self.department,
            "branch": self.branch,
            "semester": self.semester,
            "section": self.section,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "latest_academic_record": latest_record.to_dict() if latest_record else None,
            "latest_prediction": latest_pred.to_dict() if latest_pred else None,
        }
        if include_details:
            data["academic_records"] = [r.to_dict() for r in self.academic_records]
            data["predictions"] = [p.to_dict() for p in self.predictions]
        return data


class AcademicRecord(db.Model):
    __tablename__ = "academic_records"

    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(
        db.Integer,
        db.ForeignKey("students.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    attendance = db.Column(db.Float, nullable=False)
    internal_marks = db.Column(db.Float, nullable=False)
    assignment_marks = db.Column(db.Float, nullable=False)
    quiz_marks = db.Column(db.Float, nullable=False)
    previous_marks = db.Column(db.Float, nullable=False)
    actual_final_marks = db.Column(db.Float, nullable=True)
    academic_session = db.Column(db.String(50), nullable=False, default="2026-27")
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    __table_args__ = (
        db.CheckConstraint("attendance >= 0 AND attendance <= 100", name="ck_att_range"),
        db.CheckConstraint("internal_marks >= 0 AND internal_marks <= 100", name="ck_int_range"),
        db.CheckConstraint("assignment_marks >= 0 AND assignment_marks <= 100", name="ck_assign_range"),
        db.CheckConstraint("quiz_marks >= 0 AND quiz_marks <= 100", name="ck_quiz_range"),
        db.CheckConstraint("previous_marks >= 0 AND previous_marks <= 100", name="ck_prev_range"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "student_id": self.student_id,
            "attendance": round(float(self.attendance), 2),
            "internal_marks": round(float(self.internal_marks), 2),
            "assignment_marks": round(float(self.assignment_marks), 2),
            "quiz_marks": round(float(self.quiz_marks), 2),
            "previous_marks": round(float(self.previous_marks), 2),
            "actual_final_marks": (
                round(float(self.actual_final_marks), 2)
                if self.actual_final_marks is not None
                else None
            ),
            "academic_session": self.academic_session,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class TrainingRecord(db.Model):
    """Dedicated historical/synthetic training dataset table, kept separate from new prediction records."""

    __tablename__ = "training_records"

    id = db.Column(db.Integer, primary_key=True)
    source_student_id = db.Column(db.String(50), nullable=True)
    student_name = db.Column(db.String(150), nullable=True)
    department = db.Column(db.String(100), nullable=True)
    attendance = db.Column(db.Float, nullable=False)
    internal_marks = db.Column(db.Float, nullable=False)
    assignment_marks = db.Column(db.Float, nullable=False)
    quiz_marks = db.Column(db.Float, nullable=False)
    previous_marks = db.Column(db.Float, nullable=False)
    actual_final_marks = db.Column(db.Float, nullable=False)
    source_type = db.Column(db.String(30), nullable=False, index=True)  # 'synthetic' or 'historical'
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "source_student_id": self.source_student_id,
            "student_name": self.student_name,
            "department": self.department,
            "attendance": self.attendance,
            "internal_marks": self.internal_marks,
            "assignment_marks": self.assignment_marks,
            "quiz_marks": self.quiz_marks,
            "previous_marks": self.previous_marks,
            "actual_final_marks": self.actual_final_marks,
            "source_type": self.source_type,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class Prediction(db.Model):
    __tablename__ = "predictions"

    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(
        db.Integer,
        db.ForeignKey("students.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    attendance = db.Column(db.Float, nullable=False)
    internal_marks = db.Column(db.Float, nullable=False)
    assignment_marks = db.Column(db.Float, nullable=False)
    quiz_marks = db.Column(db.Float, nullable=False)
    previous_marks = db.Column(db.Float, nullable=False)
    predicted_marks = db.Column(db.Float, nullable=False)
    performance_category = db.Column(db.String(50), nullable=False, index=True)
    model_version = db.Column(db.String(80), nullable=False, index=True)
    is_demo_prediction = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False, index=True)

    def to_dict(self):
        return {
            "id": self.id,
            "student_id": self.student_id,
            "student_code": self.student.student_id if self.student else None,
            "student_name": self.student.student_name if self.student else "Ad-hoc Evaluation",
            "department": self.student.department if self.student else None,
            "semester": self.student.semester if self.student else None,
            "section": self.student.section if self.student else None,
            "attendance": round(float(self.attendance), 2),
            "internal_marks": round(float(self.internal_marks), 2),
            "assignment_marks": round(float(self.assignment_marks), 2),
            "quiz_marks": round(float(self.quiz_marks), 2),
            "previous_marks": round(float(self.previous_marks), 2),
            "predicted_marks": round(float(self.predicted_marks), 2),
            "performance_category": self.performance_category,
            "model_version": self.model_version,
            "is_demo_prediction": self.is_demo_prediction,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class UploadHistory(db.Model):
    __tablename__ = "upload_history"

    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(255), nullable=False)
    upload_type = db.Column(db.String(40), nullable=False, default="students")
    total_rows = db.Column(db.Integer, nullable=False, default=0)
    successful_rows = db.Column(db.Integer, nullable=False, default=0)
    failed_rows = db.Column(db.Integer, nullable=False, default=0)
    upload_date = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "filename": self.filename,
            "upload_type": self.upload_type,
            "total_rows": self.total_rows,
            "successful_rows": self.successful_rows,
            "failed_rows": self.failed_rows,
            "upload_date": self.upload_date.isoformat() if self.upload_date else None,
        }


class ModelHistory(db.Model):
    __tablename__ = "model_history"

    id = db.Column(db.Integer, primary_key=True)
    model_version = db.Column(db.String(80), unique=True, nullable=False, index=True)
    algorithm = db.Column(db.String(100), nullable=False, default="Multiple Linear Regression")
    dataset_type = db.Column(db.String(30), nullable=False)  # 'synthetic' or 'historical'
    training_records = db.Column(db.Integer, nullable=False)
    test_records = db.Column(db.Integer, nullable=False, default=0)
    mae = db.Column(db.Float, nullable=False)
    mse = db.Column(db.Float, nullable=False)
    rmse = db.Column(db.Float, nullable=False)
    r2_score = db.Column(db.Float, nullable=False)
    intercept = db.Column(db.Float, nullable=False)
    coefficients_json = db.Column(db.Text, nullable=False)
    model_path = db.Column(db.String(255), nullable=False)
    model_blob = db.Column(db.LargeBinary, nullable=True)
    trained_at = db.Column(db.DateTime(timezone=True), default=utcnow, nullable=False)
    is_active = db.Column(db.Boolean, default=False, nullable=False, index=True)

    def get_coefficients(self):
        try:
            return json.loads(self.coefficients_json)
        except Exception:
            return {}

    def to_dict(self):
        return {
            "id": self.id,
            "model_version": self.model_version,
            "algorithm": self.algorithm,
            "dataset_type": self.dataset_type,
            "is_demo_model": self.dataset_type == "synthetic",
            "training_records": self.training_records,
            "test_records": self.test_records,
            "mae": round(float(self.mae), 4),
            "mse": round(float(self.mse), 4),
            "rmse": round(float(self.rmse), 4),
            "r2_score": round(float(self.r2_score), 4),
            "intercept": round(float(self.intercept), 6),
            "coefficients": self.get_coefficients(),
            "trained_at": self.trained_at.isoformat() if self.trained_at else None,
            "is_active": self.is_active,
        }


class AppSetting(db.Model):
    __tablename__ = "app_settings"

    key = db.Column(db.String(80), primary_key=True)
    value = db.Column(db.Text, nullable=False)
    updated_at = db.Column(
        db.DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

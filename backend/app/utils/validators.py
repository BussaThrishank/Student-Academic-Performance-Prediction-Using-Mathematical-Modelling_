import json
import re
from ..extensions import db
from ..models import AppSetting

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

DEFAULT_PERFORMANCE_CONFIG = {
    "passing_threshold": 40.0,
    "categories": {
        "excellent_min": 80.0,
        "good_min": 65.0,
        "average_min": 40.0,
    },
}


def validate_email(email: str) -> bool:
    return bool(email and EMAIL_REGEX.match(email.strip()))


def parse_float_range(value, field_name: str, min_val=0.0, max_val=100.0, required=True):
    if value is None or value == "":
        if not required:
            return None, None
        return None, f"{field_name} is required"
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None, f"{field_name} must be a valid number"
    if num != num:  # NaN check
        return None, f"{field_name} cannot be NaN"
    if num < min_val or num > max_val:
        return None, f"{field_name} must be between {min_val} and {max_val}"
    return round(num, 2), None


def parse_int_range(value, field_name: str, min_val=1, max_val=12):
    if value is None or value == "":
        return None, f"{field_name} is required"
    try:
        num = int(float(value))
        if float(value) != num:
            return None, f"{field_name} must be an integer"
    except (TypeError, ValueError):
        return None, f"{field_name} must be a valid integer"
    if num < min_val or num > max_val:
        return None, f"{field_name} must be between {min_val} and {max_val}"
    return num, None


def validate_student_payload(data: dict, require_all_academic: bool = True, require_final: bool = False):
    errors = {}
    cleaned = {}

    student_id = str(data.get("student_id", "")).strip()
    student_name = str(data.get("student_name", "")).strip()
    department = str(data.get("department", "")).strip()
    branch = str(data.get("branch", "")).strip()
    section = str(data.get("section", "")).strip().upper()
    academic_session = str(data.get("academic_session", "2026-27")).strip() or "2026-27"

    if not student_id:
        errors["student_id"] = "Student ID is required"
    elif len(student_id) > 50:
        errors["student_id"] = "Student ID must be at most 50 characters"
    else:
        cleaned["student_id"] = student_id

    if not student_name:
        errors["student_name"] = "Student name is required"
    elif len(student_name) > 150:
        errors["student_name"] = "Student name must be at most 150 characters"
    else:
        cleaned["student_name"] = student_name

    if not department:
        errors["department"] = "Department is required"
    else:
        cleaned["department"] = department

    if not branch:
        errors["branch"] = "Branch is required"
    else:
        cleaned["branch"] = branch

    sem, sem_err = parse_int_range(data.get("semester"), "Semester", 1, 10)
    if sem_err:
        errors["semester"] = sem_err
    else:
        cleaned["semester"] = sem

    if not section:
        errors["section"] = "Section is required"
    elif len(section) > 20:
        errors["section"] = "Section must be at most 20 characters"
    else:
        cleaned["section"] = section

    cleaned["academic_session"] = academic_session

    numeric_fields = [
        ("attendance", "Attendance"),
        ("internal_marks", "Internal marks"),
        ("assignment_marks", "Assignment marks"),
        ("quiz_marks", "Quiz marks"),
        ("previous_marks", "Previous marks"),
    ]
    for key, label in numeric_fields:
        val, err = parse_float_range(data.get(key), label, 0.0, 100.0, required=require_all_academic)
        if err:
            errors[key] = err
        else:
            cleaned[key] = val

    final_key = "actual_final_marks" if "actual_final_marks" in data else "final_marks"
    final_val, final_err = parse_float_range(
        data.get(final_key), "Final marks", 0.0, 100.0, required=require_final
    )
    if final_err:
        errors["actual_final_marks"] = final_err
    else:
        cleaned["actual_final_marks"] = final_val

    return cleaned, errors


def get_performance_config() -> dict:
    setting = db.session.get(AppSetting, "performance_config")
    if not setting:
        return json.loads(json.dumps(DEFAULT_PERFORMANCE_CONFIG))
    try:
        parsed = json.loads(setting.value)
        passing = float(parsed.get("passing_threshold", 40.0))
        cats = parsed.get("categories", {})
        return {
            "passing_threshold": passing,
            "categories": {
                "excellent_min": float(cats.get("excellent_min", 80.0)),
                "good_min": float(cats.get("good_min", 65.0)),
                "average_min": float(cats.get("average_min", passing)),
            },
        }
    except Exception:
        return json.loads(json.dumps(DEFAULT_PERFORMANCE_CONFIG))


def save_performance_config(config: dict) -> dict:
    passing = float(config.get("passing_threshold", 40.0))
    cats = config.get("categories", {})
    excellent_min = float(cats.get("excellent_min", 80.0))
    good_min = float(cats.get("good_min", 65.0))
    average_min = float(cats.get("average_min", passing))

    if not (0 <= passing <= 100):
        raise ValueError("Passing threshold must be between 0 and 100")
    if not (0 <= average_min <= good_min <= excellent_min <= 100):
        raise ValueError(
            "Category thresholds must satisfy 0 <= Average <= Good <= Excellent <= 100"
        )

    payload = {
        "passing_threshold": round(passing, 2),
        "categories": {
            "excellent_min": round(excellent_min, 2),
            "good_min": round(good_min, 2),
            "average_min": round(average_min, 2),
        },
    }
    setting = db.session.get(AppSetting, "performance_config")
    if not setting:
        setting = AppSetting(key="performance_config", value=json.dumps(payload))
        db.session.add(setting)
    else:
        setting.value = json.dumps(payload)
    db.session.commit()
    return payload


def classify_performance(predicted_marks: float, config: dict | None = None) -> str:
    cfg = config or get_performance_config()
    cats = cfg["categories"]
    score = float(predicted_marks)
    if score >= cats["excellent_min"]:
        return "Excellent"
    if score >= cats["good_min"]:
        return "Good"
    if score >= cats["average_min"]:
        return "Average"
    return "Needs Improvement"

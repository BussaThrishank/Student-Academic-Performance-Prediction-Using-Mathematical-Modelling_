from functools import wraps
from flask import Blueprint, jsonify, request, session
from flask_login import current_user, login_required, login_user, logout_user

from ..extensions import bcrypt, db
from ..models import Lecturer
from ..utils.validators import validate_email

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def head_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        if getattr(current_user, "role", "lecturer") != "head":
            return (
                jsonify(
                    {
                        "error": "Forbidden. Only the Head can create or manage lecturer accounts."
                    }
                ),
                403,
            )
        return fn(*args, **kwargs)

    return wrapper


@auth_bp.route("/setup-status", methods=["GET"])
def setup_status():
    """Public registration is disabled; report head availability only."""
    has_head = Lecturer.query.filter_by(role="head").count() > 0
    return jsonify({"needs_setup": False, "public_registration": False, "has_head": has_head}), 200


@auth_bp.route("/setup", methods=["POST"])
def disabled_public_setup():
    """Public account creation is disabled. Only the Head can create lecturer accounts."""
    return (
        jsonify(
            {
                "error": "Public account creation is disabled. Please sign in; only the Head can create lecturer accounts."
            }
        ),
        403,
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    remember = bool(data.get("remember", True))

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    lecturer = Lecturer.query.filter_by(email=email).first()
    if not lecturer or not bcrypt.check_password_hash(lecturer.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    session.permanent = True
    login_user(lecturer, remember=remember)

    return (
        jsonify(
            {
                "message": "Login successful.",
                "lecturer": lecturer.to_dict(),
            }
        ),
        200,
    )


@auth_bp.route("/logout", methods=["POST"])
@login_required
def logout():
    logout_user()
    session.clear()
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.route("/me", methods=["GET"])
@login_required
def me():
    return jsonify({"lecturer": current_user.to_dict()}), 200


@auth_bp.route("/lecturers", methods=["GET"])
@head_required
def list_lecturers():
    lecturers = Lecturer.query.order_by(Lecturer.created_at.asc()).all()
    return jsonify({"lecturers": [l.to_dict() for l in lecturers]}), 200


@auth_bp.route("/lecturers", methods=["POST"])
@head_required
def create_lecturer():
    """Head-only endpoint to create new lecturer accounts."""
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    role = str(data.get("role", "lecturer")).strip().lower()

    if role not in ("lecturer", "head"):
        role = "lecturer"

    errors = {}
    if not name or len(name) < 2:
        errors["name"] = "Full name is required (at least 2 characters)."
    if not validate_email(email):
        errors["email"] = "A valid email address is required."
    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters long."

    if errors:
        return jsonify({"error": "Validation failed", "details": errors}), 400

    if Lecturer.query.filter_by(email=email).first():
        return (
            jsonify(
                {
                    "error": f"A lecturer account with email '{email}' already exists.",
                    "details": {"email": "Email is already registered."},
                }
            ),
            409,
        )

    pw_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    new_lecturer = Lecturer(name=name, email=email, password_hash=pw_hash, role=role)
    db.session.add(new_lecturer)
    db.session.commit()

    return (
        jsonify(
            {
                "message": f"Lecturer account created for {new_lecturer.name}.",
                "lecturer": new_lecturer.to_dict(),
            }
        ),
        201,
    )


@auth_bp.route("/lecturers/<int:lecturer_id>", methods=["DELETE"])
@head_required
def delete_lecturer(lecturer_id: int):
    if lecturer_id == current_user.id:
        return jsonify({"error": "You cannot delete your own active Head account."}), 400

    lecturer = db.session.get(Lecturer, lecturer_id)
    if not lecturer:
        return jsonify({"error": "Lecturer account not found."}), 404

    db.session.delete(lecturer)
    db.session.commit()
    return jsonify({"message": f"Removed lecturer account '{lecturer.email}'."}), 200

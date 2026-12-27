from flask import Blueprint, jsonify, request, session
from flask_login import current_user, login_required, login_user, logout_user

from ..extensions import bcrypt, db
from ..models import Lecturer
from ..utils.validators import validate_email

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.route("/setup-status", methods=["GET"])
def setup_status():
    """Check if initial lecturer account has been created."""
    count = Lecturer.query.count()
    return jsonify({"needs_setup": count == 0}), 200


@auth_bp.route("/setup", methods=["POST"])
def initial_setup():
    """
    Secure one-time lecturer account creation.
    Only permitted when zero lecturers exist in the database.
    """
    if Lecturer.query.count() > 0:
        return (
            jsonify(
                {
                    "error": "Initial setup has already been completed. Please log in with your lecturer credentials."
                }
            ),
            403,
        )

    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    errors = {}
    if not name or len(name) < 2:
        errors["name"] = "Lecturer full name is required (at least 2 characters)."
    if not validate_email(email):
        errors["email"] = "A valid lecturer email address is required."
    if len(password) < 8:
        errors["password"] = "Password must be at least 8 characters long."

    if errors:
        return jsonify({"error": "Validation failed", "details": errors}), 400

    pw_hash = bcrypt.generate_password_hash(password).decode("utf-8")
    lecturer = Lecturer(name=name, email=email, password_hash=pw_hash)
    db.session.add(lecturer)
    db.session.commit()

    session.permanent = True
    login_user(lecturer, remember=True)

    return (
        jsonify(
            {
                "message": "Lecturer account initialized successfully.",
                "lecturer": lecturer.to_dict(),
            }
        ),
        201,
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    if Lecturer.query.count() == 0:
        return (
            jsonify(
                {
                    "error": "No lecturer account exists yet. Complete first-time lecturer setup first.",
                    "needs_setup": True,
                }
            ),
            403,
        )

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

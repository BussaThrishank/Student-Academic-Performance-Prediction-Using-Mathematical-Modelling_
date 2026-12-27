import os
from pathlib import Path
from flask import Flask, jsonify, send_from_directory
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge

from .config import config_by_name
from .extensions import bcrypt, cors, db, login_manager
from .models import Lecturer


def create_app(config_name: str | None = None) -> Flask:
    app = Flask(__name__, instance_relative_config=True)
    env_name = config_name or os.getenv("FLASK_ENV", "development")
    cfg_class = config_by_name.get(env_name, config_by_name["development"])
    app.config.from_object(cfg_class)

    # Ensure required directories exist
    Path(app.instance_path).mkdir(parents=True, exist_ok=True)
    Path(app.config["MODEL_STORE_DIR"]).mkdir(parents=True, exist_ok=True)
    Path(app.config["UPLOAD_STORE_DIR"]).mkdir(parents=True, exist_ok=True)

    # Initialize extensions
    db.init_app(app)
    bcrypt.init_app(app)
    login_manager.init_app(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    @login_manager.user_loader
    def load_user(user_id):
        return db.session.get(Lecturer, int(user_id))

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify({"error": "Authentication required. Please log in as a lecturer."}), 401

    # Register blueprints
    from .routes.auth import auth_bp
    from .routes.students import students_bp
    from .routes.uploads import uploads_bp
    from .routes.predictions import predictions_bp
    from .routes.analytics import analytics_bp
    from .routes.model import model_bp
    from .routes.reports import reports_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(students_bp)
    app.register_blueprint(uploads_bp)
    app.register_blueprint(predictions_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(model_bp)
    app.register_blueprint(reports_bp)

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "service": "Student Performance Analytics API"}), 200

    # Centralized error handlers
    @app.errorhandler(RequestEntityTooLarge)
    def handle_large_file(_err):
        return (
            jsonify(
                {
                    "error": f"Uploaded file exceeds maximum allowed size ({app.config['MAX_UPLOAD_SIZE_MB']} MB)."
                }
            ),
            413,
        )

    @app.errorhandler(HTTPException)
    def handle_http_exception(err: HTTPException):
        return jsonify({"error": err.description or err.name}), err.code

    @app.errorhandler(Exception)
    def handle_unexpected_error(err: Exception):
        app.logger.exception("Unhandled server error: %s", err)
        return jsonify({"error": "An internal server error occurred."}), 500

    with app.app_context():
        db.create_all()
        if app.config.get("AUTO_SEED_DEMO"):
            from seed_demo import seed_demo_data
            seed_demo_data(app=app)

    # Optional single-origin static serving for production (when frontend/dist is built)
    dist_dir = Path(app.config.get("FRONTEND_DIST_DIR", ""))
    if app.config.get("SERVE_FRONTEND") and dist_dir.exists():

        @app.route("/", defaults={"path": ""})
        @app.route("/<path:path>")
        def serve_spa(path: str):
            if path.startswith("api/"):
                return jsonify({"error": "Endpoint not found"}), 404
            target = dist_dir / path
            if path and target.is_file():
                return send_from_directory(str(dist_dir), path)
            return send_from_directory(str(dist_dir), "index.html")

    return app

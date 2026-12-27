import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _normalize_database_url(raw_url: str) -> str:
    if raw_url.startswith("postgres://"):
        return raw_url.replace("postgres://", "postgresql+psycopg://", 1)
    if raw_url.startswith("postgresql://"):
        return raw_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return raw_url


class Config:
    """Base Flask configuration."""

    SECRET_KEY = os.getenv("SECRET_KEY") or "dev-only-insecure-secret-change-in-prod"
    SQLALCHEMY_DATABASE_URI = _normalize_database_url(
        os.getenv(
            "DATABASE_URL", f"sqlite:///{BASE_DIR / 'instance' / 'student_analytics.db'}"
        )
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    MAX_UPLOAD_SIZE_MB = int(os.getenv("MAX_UPLOAD_SIZE_MB", "5"))
    MAX_CONTENT_LENGTH = MAX_UPLOAD_SIZE_MB * 1024 * 1024

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "false").lower() == "true"
    PERMANENT_SESSION_LIFETIME = timedelta(hours=8)

    MODEL_STORE_DIR = str(BASE_DIR / "models_store")
    UPLOAD_STORE_DIR = str(BASE_DIR / "uploads_store")
    FRONTEND_DIST_DIR = str(BASE_DIR.parent / "frontend" / "dist")
    SERVE_FRONTEND = os.getenv("SERVE_FRONTEND", "false").lower() == "true"
    AUTO_SEED_DEMO = os.getenv("AUTO_SEED_DEMO", "false").lower() == "true"

    # Optional Head/Admin bootstrap from environment variables (never hardcoded)
    HEAD_LECTURER_NAME = os.getenv("HEAD_LECTURER_NAME", "Head of Department").strip()
    HEAD_LECTURER_EMAIL = os.getenv("HEAD_LECTURER_EMAIL", "").strip().lower()
    HEAD_LECTURER_PASSWORD = os.getenv("HEAD_LECTURER_PASSWORD", "")


class DevelopmentConfig(Config):
    DEBUG = True


class ProductionConfig(Config):
    DEBUG = False
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "true").lower() == "true"


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    WTF_CSRF_ENABLED = False
    SESSION_COOKIE_SECURE = False


config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}

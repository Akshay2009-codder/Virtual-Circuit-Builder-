import os
import tempfile
from datetime import timedelta

basedir = os.path.abspath(os.path.dirname(__file__))


def _get_db_url():
    url = os.environ.get("DATABASE_URL", "").strip()
    if url:
        # Neon / Render provide "postgresql://" but SQLAlchemy needs "postgresql+psycopg2://"
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg2://", 1)
        elif url.startswith("postgresql://") and "+psycopg2" not in url:
            url = url.replace("postgresql://", "postgresql+psycopg2://", 1)
        elif url.startswith("mysql://") and "+pymysql" not in url:
            url = url.replace("mysql://", "mysql+pymysql://", 1)
        return url
    if os.environ.get("MONGODB_URI") or os.environ.get("MONGO_URI"):
        return f"sqlite:///{os.path.join(tempfile.gettempdir(), 'circuitlab_mongo.db')}"
    if os.environ.get("BLOB_READ_WRITE_TOKEN") or os.environ.get("VERCEL"):
        return "sqlite:////tmp/circuitlab.db"
    return f"sqlite:///{os.path.join(basedir, 'circuitlab.db')}"


class Config:
    SQLALCHEMY_DATABASE_URI = _get_db_url()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}

    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "circuitlab-production-jwt-secret-key-2026-secure")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=6)

    _cors = os.environ.get("CORS_ORIGINS", "*")
    CORS_ORIGINS = "*" if _cors == "*" else [o.strip() for o in _cors.split(",") if o.strip()]
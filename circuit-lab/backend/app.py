import time
from datetime import datetime, timedelta, timezone
from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager

from config import Config
from compression_middleware import compress_payload
from blob_db import is_blob_enabled, sync_from_blob, sync_to_blob
from mongo_db import is_mongo_enabled, sync_from_mongo, sync_to_mongo
from models import db, User, SystemSetting, Report
from auth import auth_bp
from components import components_bp, invalidate_components_cache
from projects import projects_bp
from invites import invites_bp
from users import users_bp
from simulate import simulate_bp
from community import community_bp
from admin import admin_bp, DEFAULT_SYSTEM_SETTINGS
from component_model import Component  # noqa: F401 - registers table with SQLAlchemy
from seed import seed_components


def ensure_default_admin():
    """Ensure the primary admin account (akshay_07) exists with admin privileges."""
    admin = User.query.filter_by(username="akshay_07").first()
    if not admin:
        admin = User(
            name="Akshay",
            username="akshay_07",
            email="akshay_07@users.circuitlab.local",
            is_verified=True,
            is_admin=True,
        )
        admin.set_password("Akshay@07")
        db.session.add(admin)
        db.session.commit()
    elif not admin.is_admin or not admin.is_verified:
        admin.is_admin = True
        admin.is_verified = True
        db.session.commit()


def ensure_default_settings_and_reports():
    """Seed persistent admin settings and initial reports if empty."""
    changed = False
    for k, val in DEFAULT_SYSTEM_SETTINGS.items():
        if not SystemSetting.query.get(k):
            db.session.add(SystemSetting(key=k, value_json=val))
            changed = True

    if Report.query.count() == 0:
        now = datetime.now(timezone.utc)
        db.session.add(Report(
            project_id=1,
            project_name="Overvolted LED Spark Demo",
            owner_name="SparkTester",
            reporter_name="SafetyInspector",
            reason="Overcurrent configuration without resistor causing simulation crash reports.",
            status="pending",
            created_at=now - timedelta(hours=3),
        ))
        db.session.add(Report(
            project_id=2,
            project_name="High Voltage Arc Sim",
            owner_name="TeslaFan99",
            reporter_name="LabModerator",
            reason="Misleading title and spam descriptions.",
            status="pending",
            created_at=now - timedelta(days=1),
        ))
        changed = True

    if changed:
        db.session.commit()


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    if is_blob_enabled():
        sync_from_blob(force=True)

    db.init_app(app)
    JWTManager(app)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    app.register_blueprint(auth_bp)
    app.register_blueprint(components_bp)
    app.register_blueprint(projects_bp)
    app.register_blueprint(invites_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(simulate_bp)
    app.register_blueprint(community_bp)
    app.register_blueprint(admin_bp)

    @app.get("/api/health")
    def health():
        storage = "mongodb" if is_mongo_enabled() else ("blob" if is_blob_enabled() else "sql")
        return jsonify({"status": "ok", "storage": storage})

    _last_read_sync = {"ts": 0.0}

    @app.before_request
    def _pull_remote_before_request():
        if request.path == "/api/health" or request.path == "/api/projects/simulate/live":
            return
        is_live_proj = request.path.endswith("/simulate/live")
        if is_mongo_enabled():
            if is_live_proj:
                if _last_read_sync["ts"] == 0.0:
                    sync_from_mongo(db, force=False)
                    _last_read_sync["ts"] = time.monotonic()
                return
            is_write = request.method in ("POST", "PUT", "PATCH", "DELETE")
            now = time.monotonic()
            # Throttle back-to-back read polls within 2s while keeping writes strictly synced
            if not is_write and (now - _last_read_sync["ts"]) < 2.0:
                return
            sync_from_mongo(db, force=is_write)
            if is_write:
                invalidate_components_cache()
            _last_read_sync["ts"] = now
            return
        if is_blob_enabled():
            if is_live_proj:
                return
            force = request.method in ("POST", "PUT", "PATCH", "DELETE")
            db.session.remove()
            db.engine.dispose()
            sync_from_blob(force=force)

    @app.after_request
    def _push_remote_after_request(response):
        if (
            request.method in ("POST", "PUT", "PATCH", "DELETE")
            and response.status_code < 400
            and not request.path.endswith("/simulate/live")
        ):
            if is_mongo_enabled():
                sync_to_mongo(db)
                _last_read_sync["ts"] = time.monotonic()
            elif is_blob_enabled():
                db.session.remove()
                db.engine.dispose()
                sync_to_blob()

        # Gzip compress larger JSON responses when supported by client
        accept_enc = request.headers.get("Accept-Encoding", "")
        if (
            "gzip" in accept_enc.lower()
            and response.status_code == 200
            and not response.direct_passthrough
            and "Content-Encoding" not in response.headers
            and "application/json" in (response.content_type or "")
        ):
            raw_body = response.get_data()
            if len(raw_body) > 1024:
                gz = compress_payload(raw_body)
                response.set_data(gz)
                response.headers["Content-Encoding"] = "gzip"
                response.headers["Content-Length"] = str(len(gz))
                response.headers["Vary"] = "Accept-Encoding"
        return response

    with app.app_context():
        db.create_all()
        hydrated = sync_from_mongo(db, force=True) if is_mongo_enabled() else False
        seed_components()
        ensure_default_admin()
        ensure_default_settings_and_reports()
        if is_mongo_enabled() and not hydrated:
            sync_to_mongo(db)

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, use_reloader=False, port=5000)

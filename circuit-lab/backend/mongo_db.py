"""
MongoDB persistence layer for CircuitLab (PyMongo).

When MONGODB_URI (or MONGO_URI) is configured, all CircuitLab collections
(users, components, follows, projects, project_collaborators, project_likes,
project_comments, project_invites, system_settings, reports) are stored in
and read from MongoDB with proper indexes.
"""

from datetime import datetime, timezone
import os
from typing import Any, Dict, List

try:
    from pymongo import MongoClient, ASCENDING
except ImportError:  # pragma: no cover
    MongoClient = None
    ASCENDING = 1

_client = None
_indexes_ready = False
_local_version = -1


def get_mongo_uri() -> str:
    return (os.environ.get("MONGODB_URI") or os.environ.get("MONGO_URI") or "").strip()


def get_mongo_db_name() -> str:
    return (os.environ.get("MONGODB_DB") or "circuitlab").strip() or "circuitlab"


def is_mongo_enabled() -> bool:
    return bool(get_mongo_uri()) and MongoClient is not None


def get_mongo_db():
    global _client
    if not is_mongo_enabled():
        return None
    if _client is None:
        _client = MongoClient(
            get_mongo_uri(),
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            socketTimeoutMS=10000,
        )
    return _client[get_mongo_db_name()]


def _ensure_indexes(mdb):
    global _indexes_ready
    if _indexes_ready or mdb is None:
        return
    mdb["users"].create_index([("username", ASCENDING)], unique=True)
    mdb["users"].create_index([("email", ASCENDING)], unique=True)
    mdb["components"].create_index([("key", ASCENDING)], unique=True)
    mdb["projects"].create_index([("user_id", ASCENDING)])
    mdb["projects"].create_index([("is_public", ASCENDING)])
    mdb["follows"].create_index([("follower_id", ASCENDING), ("followee_id", ASCENDING)], unique=True)
    mdb["project_collaborators"].create_index([("project_id", ASCENDING), ("user_id", ASCENDING)], unique=True)
    mdb["project_likes"].create_index([("project_id", ASCENDING), ("user_id", ASCENDING)], unique=True)
    mdb["project_comments"].create_index([("project_id", ASCENDING)])
    mdb["project_invites"].create_index([("project_id", ASCENDING), ("to_user_id", ASCENDING)], unique=True)
    mdb["system_settings"].create_index([("key", ASCENDING)], unique=True)
    _indexes_ready = True


def _dt_to_iso(val):
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.isoformat()
    return str(val)


def _parse_dt(val):
    if not val:
        return None
    if isinstance(val, datetime):
        return val
    try:
        return datetime.fromisoformat(str(val))
    except Exception:
        return None


def _get_remote_version(mdb) -> int:
    meta = mdb["_sync_meta"].find_one({"_id": "state"})
    return int(meta.get("version", 0)) if meta else 0


def sync_from_mongo(db, force: bool = False) -> bool:
    """Hydrate local SQLAlchemy SQLite cache from MongoDB if remote data exists."""
    global _local_version
    mdb = get_mongo_db()
    if mdb is None:
        return False

    try:
        _ensure_indexes(mdb)
        remote_ver = _get_remote_version(mdb)
        has_remote = mdb["users"].estimated_document_count() > 0 or mdb["components"].estimated_document_count() > 0
        if not has_remote:
            return False
        if not force and remote_ver == _local_version and remote_ver > 0:
            return True

        from models import (
            User, Follow, Project, ProjectCollaborator,
            ProjectLike, ProjectComment, ProjectInvite,
            SystemSetting, Report,
        )
        from component_model import Component

        # Clear tables in reverse FK dependency order
        for model in (
            ProjectInvite, ProjectComment, ProjectLike, ProjectCollaborator,
            Follow, Project, Report, SystemSetting, Component, User,
        ):
            db.session.query(model).delete()
        db.session.flush()

        for doc in mdb["users"].find():
            db.session.add(User(
                id=doc["id"],
                name=doc["name"],
                username=doc["username"],
                email=doc["email"],
                password_hash=doc["password_hash"],
                bio=doc.get("bio", ""),
                created_at=_parse_dt(doc.get("created_at")),
                is_verified=bool(doc.get("is_verified", False)),
                otp_code=doc.get("otp_code"),
                otp_expires_at=_parse_dt(doc.get("otp_expires_at")),
                otp_last_sent_at=_parse_dt(doc.get("otp_last_sent_at")),
                is_admin=bool(doc.get("is_admin", False)),
            ))

        for doc in mdb["components"].find():
            db.session.add(Component(
                id=doc["id"],
                key=doc["key"],
                name=doc["name"],
                category=doc["category"],
                description=doc.get("description", ""),
                model_type=doc["model_type"],
                unit=doc.get("unit"),
                default_value=doc.get("default_value"),
                terminal_count=doc.get("terminal_count", 2),
                spec=doc.get("spec") or {},
            ))

        for doc in mdb["follows"].find():
            db.session.add(Follow(
                id=doc["id"],
                follower_id=doc["follower_id"],
                followee_id=doc["followee_id"],
                created_at=_parse_dt(doc.get("created_at")),
            ))

        for doc in mdb["projects"].find():
            db.session.add(Project(
                id=doc["id"],
                user_id=doc["user_id"],
                name=doc["name"],
                description=doc.get("description", ""),
                status=doc.get("status", "in_progress"),
                circuit_json=doc.get("circuit_json") or {"nodes": [], "edges": []},
                last_run_status=doc.get("last_run_status"),
                last_run_at=_parse_dt(doc.get("last_run_at")),
                run_count=doc.get("run_count", 0),
                is_public=bool(doc.get("is_public", False)),
                created_at=_parse_dt(doc.get("created_at")),
                updated_at=_parse_dt(doc.get("updated_at")),
            ))

        for doc in mdb["project_collaborators"].find():
            db.session.add(ProjectCollaborator(
                id=doc["id"],
                project_id=doc["project_id"],
                user_id=doc["user_id"],
                added_at=_parse_dt(doc.get("added_at")),
            ))

        for doc in mdb["project_likes"].find():
            db.session.add(ProjectLike(
                id=doc["id"],
                project_id=doc["project_id"],
                user_id=doc["user_id"],
                created_at=_parse_dt(doc.get("created_at")),
            ))

        for doc in mdb["project_comments"].find():
            db.session.add(ProjectComment(
                id=doc["id"],
                project_id=doc["project_id"],
                user_id=doc["user_id"],
                body=doc["body"],
                created_at=_parse_dt(doc.get("created_at")),
            ))

        for doc in mdb["project_invites"].find():
            db.session.add(ProjectInvite(
                id=doc["id"],
                project_id=doc["project_id"],
                from_user_id=doc["from_user_id"],
                to_user_id=doc["to_user_id"],
                status=doc.get("status", "pending"),
                created_at=_parse_dt(doc.get("created_at")),
                responded_at=_parse_dt(doc.get("responded_at")),
            ))

        for doc in mdb["system_settings"].find():
            db.session.add(SystemSetting(
                key=doc["key"],
                value_json=doc["value_json"],
                updated_at=_parse_dt(doc.get("updated_at")),
            ))

        for doc in mdb["reports"].find():
            db.session.add(Report(
                id=doc["id"],
                project_id=doc["project_id"],
                project_name=doc["project_name"],
                owner_name=doc.get("owner_name", "Unknown"),
                reporter_name=doc.get("reporter_name", "Community"),
                reason=doc["reason"],
                status=doc.get("status", "pending"),
                created_at=_parse_dt(doc.get("created_at")),
            ))

        db.session.commit()
        _local_version = remote_ver
        return True
    except Exception as exc:
        db.session.rollback()
        print(f"[mongo_db] sync_from_mongo failed: {exc}")
        return False


def _replace_collection(mdb, name: str, docs: List[Dict[str, Any]]):
    col = mdb[name]
    col.delete_many({})
    if docs:
        col.insert_many(docs)


def sync_to_mongo(db) -> bool:
    """Persist all SQLAlchemy state into MongoDB collections."""
    global _local_version
    mdb = get_mongo_db()
    if mdb is None:
        return False

    try:
        _ensure_indexes(mdb)
        from models import (
            User, Follow, Project, ProjectCollaborator,
            ProjectLike, ProjectComment, ProjectInvite,
            SystemSetting, Report,
        )
        from component_model import Component

        _replace_collection(mdb, "users", [
            {
                "_id": u.id,
                "id": u.id,
                "name": u.name,
                "username": u.username,
                "email": u.email,
                "password_hash": u.password_hash,
                "bio": u.bio or "",
                "created_at": _dt_to_iso(u.created_at),
                "is_verified": bool(u.is_verified),
                "otp_code": u.otp_code,
                "otp_expires_at": _dt_to_iso(u.otp_expires_at),
                "otp_last_sent_at": _dt_to_iso(u.otp_last_sent_at),
                "is_admin": bool(u.is_admin),
            }
            for u in User.query.all()
        ])

        _replace_collection(mdb, "components", [
            {
                "_id": c.id,
                "id": c.id,
                "key": c.key,
                "name": c.name,
                "category": c.category,
                "description": c.description or "",
                "model_type": c.model_type,
                "unit": c.unit,
                "default_value": c.default_value,
                "terminal_count": c.terminal_count,
                "spec": c.spec or {},
            }
            for c in Component.query.all()
        ])

        _replace_collection(mdb, "follows", [
            {
                "_id": f.id,
                "id": f.id,
                "follower_id": f.follower_id,
                "followee_id": f.followee_id,
                "created_at": _dt_to_iso(f.created_at),
            }
            for f in Follow.query.all()
        ])

        _replace_collection(mdb, "projects", [
            {
                "_id": p.id,
                "id": p.id,
                "user_id": p.user_id,
                "name": p.name,
                "description": p.description or "",
                "status": p.status,
                "circuit_json": p.circuit_json or {"nodes": [], "edges": []},
                "last_run_status": p.last_run_status,
                "last_run_at": _dt_to_iso(p.last_run_at),
                "run_count": p.run_count or 0,
                "is_public": bool(p.is_public),
                "created_at": _dt_to_iso(p.created_at),
                "updated_at": _dt_to_iso(p.updated_at),
            }
            for p in Project.query.all()
        ])

        _replace_collection(mdb, "project_collaborators", [
            {
                "_id": c.id,
                "id": c.id,
                "project_id": c.project_id,
                "user_id": c.user_id,
                "added_at": _dt_to_iso(c.added_at),
            }
            for c in ProjectCollaborator.query.all()
        ])

        _replace_collection(mdb, "project_likes", [
            {
                "_id": l.id,
                "id": l.id,
                "project_id": l.project_id,
                "user_id": l.user_id,
                "created_at": _dt_to_iso(l.created_at),
            }
            for l in ProjectLike.query.all()
        ])

        _replace_collection(mdb, "project_comments", [
            {
                "_id": c.id,
                "id": c.id,
                "project_id": c.project_id,
                "user_id": c.user_id,
                "body": c.body,
                "created_at": _dt_to_iso(c.created_at),
            }
            for c in ProjectComment.query.all()
        ])

        _replace_collection(mdb, "project_invites", [
            {
                "_id": i.id,
                "id": i.id,
                "project_id": i.project_id,
                "from_user_id": i.from_user_id,
                "to_user_id": i.to_user_id,
                "status": i.status,
                "created_at": _dt_to_iso(i.created_at),
                "responded_at": _dt_to_iso(i.responded_at),
            }
            for i in ProjectInvite.query.all()
        ])

        _replace_collection(mdb, "system_settings", [
            {
                "_id": s.key,
                "key": s.key,
                "value_json": s.value_json,
                "updated_at": _dt_to_iso(s.updated_at),
            }
            for s in SystemSetting.query.all()
        ])

        _replace_collection(mdb, "reports", [
            {
                "_id": r.id,
                "id": r.id,
                "project_id": r.project_id,
                "project_name": r.project_name,
                "owner_name": r.owner_name,
                "reporter_name": r.reporter_name,
                "reason": r.reason,
                "status": r.status,
                "created_at": _dt_to_iso(r.created_at),
            }
            for r in Report.query.all()
        ])

        next_ver = max(_local_version + 1, _get_remote_version(mdb) + 1)
        mdb["_sync_meta"].update_one(
            {"_id": "state"},
            {"$set": {"version": next_ver, "updated_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
        _local_version = next_ver
        return True
    except Exception as exc:
        print(f"[mongo_db] sync_to_mongo failed: {exc}")
        return False

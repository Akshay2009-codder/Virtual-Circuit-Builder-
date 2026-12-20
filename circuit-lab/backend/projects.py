from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from models import db, Project, ProjectCollaborator, ProjectInvite, ProjectLike, ProjectComment, SystemSetting, User

projects_bp = Blueprint("projects", __name__, url_prefix="/api/projects")


def _accessible_project(project_id, user_id):
    """Returns the project if the user owns it or has been added as a collaborator."""
    project = Project.query.filter_by(id=project_id).first()
    if not project:
        return None
    if str(project.user_id) == str(user_id):
        return project
    is_collaborator = ProjectCollaborator.query.filter_by(
        project_id=project_id, user_id=int(user_id)
    ).first()
    return project if is_collaborator else None


def _is_owner(project, user_id):
    return str(project.user_id) == str(user_id)


@projects_bp.get("")
@jwt_required()
def list_projects():
    user_id = int(get_jwt_identity())
    owned = Project.query.filter_by(user_id=user_id).all()
    collab_rows = ProjectCollaborator.query.filter_by(user_id=user_id).all()
    shared_ids = {c.project_id for c in collab_rows}
    shared = Project.query.filter(Project.id.in_(shared_ids)).all() if shared_ids else []
    items = sorted(
        owned + shared,
        key=lambda p: p.updated_at.replace(tzinfo=None) if p.updated_at else datetime.min,
        reverse=True,
    )
    if not items:
        return jsonify({"projects": []}), 200

    # Batch-load owners and collaborator counts to avoid N+1 SQL queries
    owner_ids = {p.user_id for p in items}
    project_ids = [p.id for p in items]
    owners = {u.id: u for u in User.query.filter(User.id.in_(owner_ids)).all()}
    collab_counts = dict(
        db.session.query(ProjectCollaborator.project_id, db.func.count(ProjectCollaborator.id))
        .filter(ProjectCollaborator.project_id.in_(project_ids))
        .group_by(ProjectCollaborator.project_id)
        .all()
    )

    payload = []
    for p in items:
        owner = owners.get(p.user_id)
        payload.append({
            "id": p.id,
            "name": p.name,
            "description": p.description or "",
            "status": p.status,
            "circuit_json": p.circuit_json or {"nodes": [], "edges": []},
            "last_run_status": p.last_run_status,
            "last_run_at": p.last_run_at.isoformat() if p.last_run_at else None,
            "run_count": p.run_count or 0,
            "is_public": bool(p.is_public),
            "created_at": p.created_at.isoformat(),
            "updated_at": p.updated_at.isoformat(),
            "is_owner": p.user_id == user_id,
            "is_collaborator": p.user_id != user_id and p.id in shared_ids,
            "owner_id": p.user_id,
            "owner_name": owner.name if owner else "Unknown",
            "owner_username": owner.username if owner else "",
            "collaborators_count": collab_counts.get(p.id, 0),
        })
    return jsonify({"projects": payload}), 200


@projects_bp.post("")
@jwt_required()
def create_project():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    max_setting = SystemSetting.query.get("max_projects_per_user")
    max_projects = int(max_setting.value_json) if max_setting and max_setting.value_json is not None else 50
    if not (user and user.is_admin):
        current_count = Project.query.filter_by(user_id=user_id).count()
        if current_count >= max_projects:
            return jsonify({"error": f"Project limit reached ({max_projects} circuits). Delete an unused circuit first."}), 403

    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "Untitled Circuit").strip()[:120]
    description = (data.get("description") or "").strip()[:2000]
    circuit_json = data.get("circuit_json") or {"nodes": [], "edges": []}

    project = Project(
        user_id=user_id, name=name, description=description,
        circuit_json=circuit_json, status="in_progress",
    )
    db.session.add(project)
    db.session.commit()
    return jsonify({"project": project.to_dict(viewer_id=user_id)}), 201


@projects_bp.get("/<int:project_id>")
@jwt_required()
def get_project(project_id):
    user_id = int(get_jwt_identity())
    project = _accessible_project(project_id, user_id)
    if not project:
        viewer = User.query.get(user_id)
        if viewer and viewer.is_admin:
            project = Project.query.filter_by(id=project_id).first()
    if not project:
        # not owned/shared with this user - but anyone can view a public one, read-only
        project = Project.query.filter_by(id=project_id, is_public=True).first()
    if not project:
        return jsonify({"error": "Project not found."}), 404
    return jsonify({"project": project.to_dict(viewer_id=user_id)}), 200


@projects_bp.route("/<int:project_id>", methods=["PUT", "PATCH"])
@jwt_required()
def update_project(project_id):
    user_id = int(get_jwt_identity())
    project = _accessible_project(project_id, user_id)
    if not project:
        return jsonify({"error": "Project not found."}), 404

    data = request.get_json(silent=True) or {}
    if "is_public" in data and bool(data["is_public"]) and not project.is_public:
        user = User.query.get(user_id)
        gal_setting = SystemSetting.query.get("gallery_submissions_enabled")
        if gal_setting and gal_setting.value_json is False and not (user and user.is_admin):
            return jsonify({"error": "Public gallery submissions are currently disabled by the administrator."}), 403

    if "name" in data:
        project.name = (data["name"] or "Untitled Circuit").strip()[:120]
    if "description" in data:
        project.description = (data["description"] or "").strip()[:2000]
    if "circuit_json" in data:
        project.circuit_json = data["circuit_json"]
    if "status" in data and data["status"] in ("in_progress", "completed", "error"):
        project.status = data["status"]
    if "is_public" in data:
        project.is_public = bool(data["is_public"])

    db.session.commit()
    return jsonify({"project": project.to_dict(viewer_id=user_id)}), 200


@projects_bp.delete("/<int:project_id>")
@jwt_required()
def delete_project(project_id):
    user_id = int(get_jwt_identity())
    project = Project.query.filter_by(id=project_id, user_id=user_id).first()
    if not project:
        return jsonify({"error": "Project not found, or you don't own it."}), 404
    ProjectCollaborator.query.filter_by(project_id=project_id).delete()
    ProjectInvite.query.filter_by(project_id=project_id).delete()
    ProjectLike.query.filter_by(project_id=project_id).delete()
    ProjectComment.query.filter_by(project_id=project_id).delete()
    db.session.delete(project)
    db.session.commit()
    return jsonify({"deleted": True}), 200


# --- Collaborators: shared access from another account/device. Owner-only
# to manage; any collaborator can open/edit/save the circuit itself. ---

@projects_bp.get("/<int:project_id>/collaborators")
@jwt_required()
def list_collaborators(project_id):
    user_id = int(get_jwt_identity())
    project = _accessible_project(project_id, user_id)
    if not project:
        return jsonify({"error": "Project not found."}), 404
    items = ProjectCollaborator.query.filter_by(project_id=project_id).all()
    return jsonify({"collaborators": [c.to_dict() for c in items]}), 200


@projects_bp.post("/<int:project_id>/collaborators")
@jwt_required()
def add_collaborator(project_id):
    """Directly adds a teammate to this circuit by username for immediate co-working."""
    user_id = int(get_jwt_identity())
    project = _accessible_project(project_id, user_id)
    if not project:
        return jsonify({"error": "Project not found."}), 404

    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip().lstrip("@").lower()
    if not username:
        return jsonify({"error": "Enter a username."}), 400

    target = User.query.filter(db.func.lower(User.username) == username).first()
    if not target:
        return jsonify({"error": "No CircuitLab account with that username. They need to register first."}), 404
    if target.id == project.user_id:
        return jsonify({"error": "That user is the circuit owner."}), 400
    if target.id == user_id:
        return jsonify({"error": "That's your own account."}), 400

    already_collab = ProjectCollaborator.query.filter_by(project_id=project_id, user_id=target.id).first()
    if already_collab:
        return jsonify({"error": f"@{target.username} already has team access."}), 409

    collab = ProjectCollaborator(project_id=project_id, user_id=target.id)
    db.session.add(collab)

    existing_invite = ProjectInvite.query.filter_by(project_id=project_id, to_user_id=target.id).first()
    if existing_invite:
        existing_invite.status = "accepted"
        existing_invite.from_user_id = user_id
        existing_invite.responded_at = datetime.now(timezone.utc)
    else:
        db.session.add(ProjectInvite(
            project_id=project_id,
            from_user_id=user_id,
            to_user_id=target.id,
            status="accepted",
            responded_at=datetime.now(timezone.utc),
        ))

    db.session.commit()
    return jsonify({
        "message": f"Added @{target.username} to the team!",
        "collaborator": collab.to_dict(),
    }), 201


@projects_bp.delete("/<int:project_id>/collaborators/<int:collaborator_id>")
@jwt_required()
def remove_collaborator(project_id, collaborator_id):
    user_id = int(get_jwt_identity())
    project = Project.query.filter_by(id=project_id).first()
    if not project:
        return jsonify({"error": "Project not found."}), 404

    collab = ProjectCollaborator.query.filter_by(id=collaborator_id, project_id=project_id).first()
    if not collab:
        return jsonify({"error": "Collaborator not found."}), 404

    if project.user_id != user_id and collab.user_id != user_id:
        return jsonify({"error": "Only the project owner or the collaborator themselves can remove access."}), 403

    db.session.delete(collab)
    invite = ProjectInvite.query.filter_by(project_id=project_id, to_user_id=collab.user_id).first()
    if invite:
        db.session.delete(invite)

    db.session.commit()
    return jsonify({"deleted": True}), 200


# --- Share requests: sending an invite doesn't grant access immediately -
# the recipient has to accept it first (see invites.py for accept/decline). ---

@projects_bp.get("/<int:project_id>/invites")
@jwt_required()
def list_project_invites(project_id):
    user_id = int(get_jwt_identity())
    project = _accessible_project(project_id, user_id)
    if not project:
        return jsonify({"error": "Project not found."}), 404
    items = ProjectInvite.query.filter_by(project_id=project_id, status="pending").all()
    return jsonify({"invites": [i.to_dict() for i in items]}), 200


@projects_bp.post("/<int:project_id>/invites")
@jwt_required()
def send_invite(project_id):
    user_id = int(get_jwt_identity())
    project = _accessible_project(project_id, user_id)
    if not project:
        return jsonify({"error": "Project not found."}), 404

    data = request.get_json(silent=True) or {}
    # ShareModal.jsx sends { username }, not { email } - match that here.
    username = (data.get("username") or "").strip().lstrip("@").lower()
    if not username:
        return jsonify({"error": "Enter a username."}), 400

    target = User.query.filter(db.func.lower(User.username) == username).first()
    if not target:
        return jsonify({"error": "No CircuitLab account with that username. They need to register first."}), 404
    if str(target.id) == str(user_id):
        return jsonify({"error": "That's your own account."}), 400

    already_collab = ProjectCollaborator.query.filter_by(project_id=project_id, user_id=target.id).first()
    if already_collab:
        return jsonify({"error": f"{target.name} already has access."}), 409

    existing_invite = ProjectInvite.query.filter_by(project_id=project_id, to_user_id=target.id).first()
    if existing_invite:
        if existing_invite.status == "pending":
            return jsonify({"error": f"{target.name} already has a pending invite for this circuit."}), 409
        # they declined (or an old accepted one somehow lost its collaborator row) - let this resend
        existing_invite.status = "pending"
        existing_invite.from_user_id = user_id
        existing_invite.created_at = datetime.now(timezone.utc)
        existing_invite.responded_at = None
        db.session.commit()
        return jsonify({"invite": existing_invite.to_dict()}), 201

    invite = ProjectInvite(project_id=project_id, from_user_id=user_id, to_user_id=target.id)
    db.session.add(invite)
    db.session.commit()
    return jsonify({"invite": invite.to_dict()}), 201
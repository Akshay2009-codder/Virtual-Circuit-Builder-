from flask import Blueprint, jsonify, make_response
from flask_jwt_extended import jwt_required

from component_model import Component

components_bp = Blueprint("components", __name__, url_prefix="/api/components")

# In-memory cache of the serialized catalog (invalidated on admin mutations)
_components_cache = None


def invalidate_components_cache():
    global _components_cache
    _components_cache = None


@components_bp.get("")
@jwt_required()
def list_components():
    global _components_cache
    if _components_cache is None:
        items = Component.query.order_by(Component.category, Component.name).all()
        _components_cache = [c.to_dict() for c in items]
    resp = make_response(jsonify({"components": _components_cache}), 200)
    resp.headers["Cache-Control"] = "private, max-age=300"
    return resp


@components_bp.get("/<string:key>")
@jwt_required()
def get_component(key):
    item = Component.query.filter_by(key=key).first()
    if not item:
        return jsonify({"error": "Component not found."}), 404
    resp = make_response(jsonify({"component": item.to_dict()}), 200)
    resp.headers["Cache-Control"] = "private, max-age=300"
    return resp

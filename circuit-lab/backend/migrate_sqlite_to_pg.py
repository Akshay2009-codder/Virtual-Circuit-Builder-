"""
Migrate all existing data from local SQLite (circuitlab.db) to a PostgreSQL DATABASE_URL.
Preserves user IDs, password hashes, admin flags, projects, and resets Postgres sequences.

Usage:
    set DATABASE_URL=postgresql://...
    python migrate_sqlite_to_pg.py
"""
import os
import sqlite3
import sys

from sqlalchemy import text

from app import create_app
from models import (
    db,
    User,
    Follow,
    Project,
    ProjectCollaborator,
    ProjectLike,
    ProjectComment,
    ProjectInvite,
)
from component_model import Component

SQLITE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "circuitlab.db")

TABLES_IN_ORDER = [
    ("users", User),
    ("components", Component),
    ("follows", Follow),
    ("projects", Project),
    ("project_collaborators", ProjectCollaborator),
    ("project_likes", ProjectLike),
    ("project_comments", ProjectComment),
    ("project_invites", ProjectInvite),
]


def main():
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url or db_url.startswith("sqlite"):
        print("ERROR: Set DATABASE_URL to a PostgreSQL connection string first.")
        sys.exit(1)

    if not os.path.exists(SQLITE_PATH):
        print(f"ERROR: SQLite database not found at {SQLITE_PATH}")
        sys.exit(1)

    src = sqlite3.connect(SQLITE_PATH)
    src.row_factory = sqlite3.Row
    cur = src.cursor()

    app = create_app()
    with app.app_context():
        db.create_all()

        # Clear seeded components first if we're migrating components with exact IDs
        for table_name, model in TABLES_IN_ORDER:
            rows = cur.execute(f"SELECT * FROM {table_name}").fetchall()
            if not rows:
                continue

            cols = {c.name for c in model.__table__.columns}
            inserted = 0
            for row in rows:
                data = {k: row[k] for k in row.keys() if k in cols}
                # Convert SQLite integer booleans and JSON strings cleanly
                for col in model.__table__.columns:
                    val = data.get(col.name)
                    if val is None:
                        continue
                    if isinstance(col.type, db.Boolean):
                        data[col.name] = bool(val)
                    elif isinstance(col.type, db.JSON) and isinstance(val, str):
                        import json
                        data[col.name] = json.loads(val)
                    elif isinstance(col.type, db.DateTime) and isinstance(val, str):
                        from datetime import datetime
                        data[col.name] = datetime.fromisoformat(val)

                existing = db.session.get(model, data["id"]) if "id" in data else None
                if existing:
                    continue
                db.session.add(model(**data))
                inserted += 1

            db.session.commit()
            print(f"{table_name}: migrated {inserted} rows (total in sqlite: {len(rows)})")

            if "id" in cols:
                db.session.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('{table_name}', 'id'), "
                        f"COALESCE((SELECT MAX(id) FROM {table_name}), 1), true)"
                    )
                )
                db.session.commit()

    src.close()
    print("Migration complete.")


if __name__ == "__main__":
    main()

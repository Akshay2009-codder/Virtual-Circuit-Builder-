"""One-time migration script to push local SQLite circuitlab.db into MongoDB.

Usage:
    set MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/?retryWrites=true&w=majority
    python migrate_to_mongo.py
"""

import os
import sys

from app import app, db
from mongo_db import is_mongo_enabled, sync_to_mongo


def main():
    if not is_mongo_enabled():
        print("Error: MONGODB_URI environment variable is not set (or pymongo is not installed).")
        sys.exit(1)

    with app.app_context():
        ok = sync_to_mongo(db)
        if not ok:
            print("Migration to MongoDB failed.")
            sys.exit(1)
        print("Successfully migrated all CircuitLab tables (including admin akshay_07) to MongoDB!")


if __name__ == "__main__":
    main()

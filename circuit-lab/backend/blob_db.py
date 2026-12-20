"""
Persistent SQLite <-> Vercel Blob synchronization for serverless deployments.

Uses immutable timestamped blob pathnames (circuitlab/db-<ms>.db) plus the
strongly consistent Vercel Blob list API so every write is immediately visible
across all serverless instances with zero CDN stale-cache issues.
"""
import json
import os
import shutil
import sqlite3
import time
import urllib.error
import urllib.request

BLOB_PREFIX = "circuitlab/db-"
TMP_DB_PATH = "/tmp/circuitlab.db"
BUNDLED_DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "circuitlab.db")

_current_pathname = None
_last_check_ts = 0.0


def is_blob_enabled():
    has_mongo = bool(os.environ.get("MONGODB_URI") or os.environ.get("MONGO_URI"))
    return bool(os.environ.get("BLOB_READ_WRITE_TOKEN")) and not os.environ.get("DATABASE_URL") and not has_mongo


def _get_token():
    return os.environ.get("BLOB_READ_WRITE_TOKEN", "").strip()


def _list_db_blobs():
    token = _get_token()
    if not token:
        return []
    req = urllib.request.Request(
        f"https://blob.vercel-storage.com?prefix={BLOB_PREFIX}&limit=20",
        headers={"Authorization": f"Bearer {token}", "x-api-version": "12"},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            blobs = data.get("blobs", [])
            blobs.sort(key=lambda b: b.get("pathname", ""), reverse=True)
            return blobs
    except Exception as exc:
        print(f"[blob_db] list failed: {exc}")
        return []


def _delete_blobs(urls):
    token = _get_token()
    if not token or not urls:
        return
    req = urllib.request.Request(
        "https://blob.vercel-storage.com/delete",
        data=json.dumps({"urls": urls}).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {token}",
            "x-api-version": "12",
            "content-type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8):
            pass
    except Exception:
        pass


def _ensure_delete_journal(db_path):
    """Force single-file DELETE journal mode so no -wal/-shm sidecar files exist."""
    if not os.path.exists(db_path):
        return
    try:
        conn = sqlite3.connect(db_path)
        conn.execute("PRAGMA journal_mode=DELETE;")
        conn.commit()
        conn.close()
    except Exception:
        pass


def sync_from_blob(force=False):
    """Ensure /tmp/circuitlab.db matches the newest immutable snapshot in Vercel Blob."""
    global _current_pathname, _last_check_ts
    if not is_blob_enabled():
        return

    now = time.time()
    if not force and os.path.exists(TMP_DB_PATH) and (now - _last_check_ts) < 1.5:
        return
    _last_check_ts = now

    blobs = _list_db_blobs()
    if not blobs:
        if not os.path.exists(TMP_DB_PATH) and os.path.exists(BUNDLED_DB_PATH):
            shutil.copy2(BUNDLED_DB_PATH, TMP_DB_PATH)
            _ensure_delete_journal(TMP_DB_PATH)
        sync_to_blob()
        return

    latest = blobs[0]
    latest_path = latest.get("pathname")
    if latest_path == _current_pathname and os.path.exists(TMP_DB_PATH):
        return

    token = _get_token()
    req = urllib.request.Request(latest["url"], headers={"Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            payload = resp.read()
        tmp_part = TMP_DB_PATH + ".part"
        with open(tmp_part, "wb") as f:
            f.write(payload)
        os.replace(tmp_part, TMP_DB_PATH)
        _ensure_delete_journal(TMP_DB_PATH)
        _current_pathname = latest_path
    except Exception as exc:
        print(f"[blob_db] download failed: {exc}")
        if not os.path.exists(TMP_DB_PATH) and os.path.exists(BUNDLED_DB_PATH):
            shutil.copy2(BUNDLED_DB_PATH, TMP_DB_PATH)


def sync_to_blob():
    """Upload /tmp/circuitlab.db as a new immutable timestamped snapshot and prune older ones."""
    global _current_pathname, _last_check_ts
    if not is_blob_enabled() or not os.path.exists(TMP_DB_PATH):
        return

    _ensure_delete_journal(TMP_DB_PATH)
    token = _get_token()
    with open(TMP_DB_PATH, "rb") as f:
        payload = f.read()

    ts_ms = int(time.time() * 1000)
    pathname = f"{BLOB_PREFIX}{ts_ms:016d}.db"
    encoded_path = urllib.request.quote(pathname, safe="")

    req = urllib.request.Request(
        f"https://blob.vercel-storage.com?pathname={encoded_path}",
        data=payload,
        method="PUT",
        headers={
            "Authorization": f"Bearer {token}",
            "x-api-version": "12",
            "x-add-random-suffix": "0",
            "x-allow-overwrite": "1",
            "x-vercel-blob-access": "private",
            "content-type": "application/octet-stream",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            meta = json.loads(resp.read().decode("utf-8"))
            _current_pathname = meta.get("pathname") or pathname
            _last_check_ts = time.time()

        # Keep latest 2 snapshots, prune older ones
        old_blobs = _list_db_blobs()
        to_delete = [b["url"] for b in old_blobs[2:] if b.get("url")]
        if to_delete:
            _delete_blobs(to_delete)
    except Exception as exc:
        print(f"[blob_db] upload failed: {exc}")

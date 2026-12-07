"""Photo storage: Cloudinary when its variables are set, otherwise MongoDB (persistent, shared between replicas)."""
import hashlib
import logging
import os
import time
from urllib.parse import urlparse

import requests
from bson.binary import Binary
from pymongo import MongoClient

log = logging.getLogger(__name__)
_client = None


def _cloudinary():
    url = os.environ.get("CLOUDINARY_URL", "")
    if url.startswith("cloudinary://"):
        u = urlparse(url)
        if u.username and u.password and u.hostname:
            return u.hostname, u.username, u.password
    name, key, secret = (os.environ.get(k) for k in ("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"))
    return (name, key, secret) if name and key and secret else None


def backend_name() -> str:
    return "cloudinary" if _cloudinary() else "mongodb"


def _coll():
    global _client
    if _client is None:
        _client = MongoClient(os.environ.get("MONGO_ATLAS_URL") or os.environ["MONGO_URL"])
    return _client[os.environ["DB_NAME"]].media


def _to_cloudinary(cfg, name: str, data: bytes) -> str:
    cloud, key, secret = cfg
    params = {"folder": "solvenet", "public_id": name.rsplit(".", 1)[0], "timestamp": str(int(time.time()))}
    to_sign = "&".join(f"{k}={params[k]}" for k in sorted(params)) + secret
    params.update(api_key=key, signature=hashlib.sha1(to_sign.encode()).hexdigest())
    r = requests.post(f"https://api.cloudinary.com/v1_1/{cloud}/image/upload", data=params, files={"file": (name, data)}, timeout=30)
    r.raise_for_status()
    return r.json()["secure_url"]


def put(name: str, data: bytes, content_type: str = "image/jpeg") -> str:
    """Store a photo and return the URL the frontend should use."""
    cfg = _cloudinary()
    if cfg:
        try:
            return _to_cloudinary(cfg, name, data)
        except Exception as exc:
            log.error("Cloudinary upload failed, storing in MongoDB instead: %s", exc)
    _coll().replace_one({"_id": name}, {"_id": name, "contentType": content_type, "data": Binary(data), "createdAt": time.time()}, upsert=True)
    return f"/api/media/{name}"

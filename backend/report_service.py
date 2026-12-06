"""Report intake helpers: evidence quality (brief 7.4), media storage, ids. No text engine, fusion, duplicates or routing here."""
import hashlib
import io
import uuid
from pathlib import Path

import numpy as np
from fastapi import HTTPException
from PIL import Image, ImageOps

import config

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
PHASH_REUSE_HAMMING = 3

_N = 32
_DCT = np.array([[np.cos(np.pi * (2 * n + 1) * k / (2 * _N)) for n in range(_N)] for k in range(_N)])


def decode_image(data: bytes) -> Image.Image:
    if not data:
        raise HTTPException(422, "No photo received. Please capture a photo with the camera.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Photo is too large. Please retake it.")
    try:
        img = Image.open(io.BytesIO(data))
        img.load()
        return ImageOps.exif_transpose(img).convert("RGB")
    except Exception:
        raise HTTPException(422, "Could not read that photo. Please retake it.")


def blur_score(img: Image.Image) -> float:
    g = img.convert("L")
    g.thumbnail((640, 640))
    a = np.asarray(g, dtype=np.float64)
    if a.shape[0] < 3 or a.shape[1] < 3:
        return 0.0
    lap = -4 * a[1:-1, 1:-1] + a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]
    return round(float(lap.var()), 2)


def phash_hex(img: Image.Image) -> str:
    a = np.asarray(img.convert("L").resize((_N, _N), Image.LANCZOS), dtype=np.float64)
    low = (_DCT @ a @ _DCT.T)[:8, :8]
    flat = low.flatten()
    med = np.median(flat[1:])
    bits = "".join("1" if v > med else "0" for v in flat)
    return f"{int(bits, 2):016x}"


def hamming(h1: str, h2: str) -> int:
    return bin(int(h1, 16) ^ int(h2, 16)).count("1")


def analyze(data: bytes) -> dict:
    img = decode_image(data)
    blur = blur_score(img)
    return {
        "img": img, "sha256": hashlib.sha256(data).hexdigest(), "pHash": phash_hex(img),
        "blurScore": blur, "lowQuality": blur < config.BLUR_MIN, "width": img.width, "height": img.height,
    }


async def find_reuse(db, sha256: str, phash: str):
    """Flag only: an earlier report with the same bytes or a near-identical perceptual hash."""
    hit = await db.reports.find_one({"mediaHash": sha256}, {"_id": 0, "id": 1})
    if hit:
        return hit["id"], 0
    cursor = db.reports.find({"pHash": {"$ne": None}}, {"_id": 0, "id": 1, "pHash": 1})
    async for r in cursor:
        d = hamming(phash, r["pHash"])
        if d <= PHASH_REUSE_HAMMING:
            return r["id"], d
    return None, None


def save_media(uploads_dir: Path, data: bytes, img: Image.Image) -> tuple[str, str]:
    key = uuid.uuid4().hex
    orig = f"{key}_orig.jpg"
    disp = f"{key}.jpg"
    (uploads_dir / orig).write_bytes(data)  # original kept untouched
    shown = img.copy()
    shown.thumbnail((960, 960))
    shown.save(uploads_dir / disp, "JPEG", quality=80, optimize=True)
    return f"/api/media/{orig}", f"/api/media/{disp}"


async def next_seq(db, name: str) -> int:
    doc = await db.counters.find_one_and_update({"_id": name}, {"$inc": {"seq": 1}}, upsert=True, return_document=True)
    return doc["seq"]


async def ensure_counters(db):
    await db.counters.update_one({"_id": "ticket"}, {"$max": {"seq": 1015}}, upsert=True)
    await db.counters.update_one({"_id": "report"}, {"$max": {"seq": 10015}}, upsert=True)

"""Deterministic MOCK AI. No models are loaded, downloaded or called (brief section 2, rule 2)."""
import hashlib
import os
from pathlib import Path

import config

ROUTER_TO_CATEGORY = {
    "pothole": "ROAD_DAMAGE", "garbage": "SOLID_WASTE",
    "waterlogging": "DRAINAGE", "other": "OTHER",
}


def _seed(data: bytes) -> int:
    return int(hashlib.sha256(data).hexdigest()[:8], 16)


def mock_detect(data: bytes) -> dict:
    s = _seed(data)
    count = s % 4  # 0..3
    detections = []
    area = 0.0
    for i in range(count):
        x1, y1 = 40 + 120 * i, 60 + 40 * i
        w, h = 100 + (s >> (i + 1)) % 60, 70 + (s >> (i + 2)) % 40
        conf = round(0.55 + ((s >> (i + 3)) % 40) / 100, 2)
        detections.append({"bbox": [x1, y1, x1 + w, y1 + h], "confidence": conf})
        area += (w * h) / (640 * 480)
    max_conf = max((d["confidence"] for d in detections), default=0.0)
    return {
        "detections": detections, "count": count, "max_confidence": max_conf,
        "coverage_fraction": round(min(1.0, area), 3), "annotated_image_url": "",
        "latency_ms": 0, "mock": True,
        "reason": "MOCK AI: deterministic placeholder derived from the image bytes; no real model was run.",
    }


def mock_route(data: bytes) -> dict:
    s = _seed(data)
    labels = config.ROUTER_LABELS
    top = labels[s % len(labels)]
    top_conf = round(0.60 + (s % 35) / 100, 2)
    rest = round((1 - top_conf) / (len(labels) - 1), 3)
    probs = {l: (top_conf if l == top else rest) for l in labels}
    return {
        "label": top, "confidence": top_conf, "probs": probs,
        "category": ROUTER_TO_CATEGORY[top], "mock": True,
        "reason": "MOCK AI: deterministic placeholder derived from the image bytes; no real model was run.",
    }


def model_info() -> dict:
    models_dir = Path(os.environ.get("MODELS_DIR", "/app/models"))
    files = sorted(p.name for p in models_dir.glob("*")) if models_dir.is_dir() else []
    return {
        "mock": True,
        "detector": {"loaded": False, "mock": True, "path": None, "classes": ["pothole"]},
        "router": {"loaded": False, "mock": True, "path": None, "classes": config.ROUTER_LABELS},
        "device": "none (mock)",
        "weight_files_found_but_not_loaded": files,
        "note": "Phase 0 never loads weights. Real YOLOv8 loaders arrive in a later phase.",
    }

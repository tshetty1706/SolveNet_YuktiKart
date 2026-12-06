"""Real YOLOv8 loaders (brief section 11). Weights are supplied by the team in /app/models; nothing is trained or downloaded.
Missing/broken weights fall back to the deterministic mock, which always reports mock=True."""
import hashlib
import logging
import os
import threading
import time
from pathlib import Path

from PIL import ImageDraw

import ai_mock
import config
import report_service

log = logging.getLogger(__name__)
_lock = threading.Lock()
_state = {"loaded": False, "detector": None, "router": None, "router_names": None, "errors": {}}

DET_ENV, ROUTER_ENV = "MODEL_PATH", "ROUTER_MODEL_PATH"


def _names_list(model):
    raw = model.names
    return [raw[i] for i in sorted(raw)] if isinstance(raw, dict) else list(raw)


def _load_one(env_name: str, expected_task: str):
    path = os.environ.get(env_name)
    if not path or not Path(path).is_file():
        return None, f"{env_name} not set or file missing ({path})"
    try:
        from ultralytics import YOLO
        model = YOLO(path)
        if getattr(model, "task", None) != expected_task:
            return None, f"{path} is a '{model.task}' model, expected '{expected_task}'"
        return model, None
    except Exception as exc:
        return None, f"could not load {path}: {exc}"


def load_all(force: bool = False) -> dict:
    with _lock:
        if _state["loaded"] and not force:
            return _state
        _state["detector"], det_err = _load_one(DET_ENV, "detect")
        _state["router"], rt_err = _load_one(ROUTER_ENV, "classify")
        _state["errors"] = {"detector": det_err, "router": rt_err}
        names = None
        if _state["router"] is not None:
            names = _names_list(_state["router"]) or \
                [s.strip() for s in os.environ.get("ROUTER_LABELS", "").split(",") if s.strip()] or config.ROUTER_LABELS
            if set(names) != set(config.ROUTER_LABELS):
                log.warning("Router class names %s differ from expected %s", names, config.ROUTER_LABELS)
        _state["router_names"] = names
        _state["loaded"] = True
        for k, e in _state["errors"].items():
            if e:
                log.error("AI %s unavailable, using MOCK: %s", k, e)
        return _state


def detect(data: bytes, uploads_dir: Path = None) -> dict:
    st = load_all()
    model = st["detector"]
    if model is None:
        return {**ai_mock.mock_detect(data), "fallback_reason": st["errors"]["detector"]}
    try:
        img = report_service.decode_image(data)
        t0 = time.perf_counter()
        res = model.predict(img, conf=config.CONF, iou=config.IOU, imgsz=config.IMGSZ, device="cpu", verbose=False)[0]
        h, w = res.orig_shape
        boxes = res.boxes.xyxy.tolist() if res.boxes is not None else []
        confs = res.boxes.conf.tolist() if res.boxes is not None else []
        dets = [{"bbox": [round(v, 1) for v in b], "confidence": round(c, 3)} for b, c in zip(boxes, confs)]
        area = sum(max(0, b[2] - b[0]) * max(0, b[3] - b[1]) for b in boxes)
        coverage = round(min(1.0, area / float(w * h)), 4) if w and h else 0.0
        ann_url = ""
        if uploads_dir is not None:
            ann = img.copy()
            draw = ImageDraw.Draw(ann)
            for d in dets:
                draw.rectangle(d["bbox"], outline=(220, 38, 38), width=max(3, w // 200))
                draw.text((d["bbox"][0] + 4, d["bbox"][1] + 4), f"pothole {d['confidence']:.2f}", fill=(255, 255, 255))
            name = f"ann_{hashlib.sha256(data).hexdigest()[:16]}.jpg"
            ann.save(uploads_dir / name, "JPEG", quality=85)
            ann_url = f"/api/media/{name}"
        return {
            "detections": dets, "count": len(dets), "max_confidence": round(max(confs), 3) if confs else 0.0,
            "coverage_fraction": coverage, "annotated_image_url": ann_url,
            "latency_ms": round((time.perf_counter() - t0) * 1000), "mock": False,
            "reason": f"Detector found {len(dets)} pothole(s), covering {round(coverage * 100, 1)}% of the photo.",
        }
    except Exception as exc:
        log.exception("Detector inference failed")
        return {**ai_mock.mock_detect(data), "fallback_reason": f"inference failed: {exc}"}


def route(data: bytes) -> dict:
    st = load_all()
    model, names = st["router"], st["router_names"]
    if model is None:
        return {**ai_mock.mock_route(data), "fallback_reason": st["errors"]["router"]}
    try:
        img = report_service.decode_image(data)
        res = model.predict(img, imgsz=config.ROUTER_IMGSZ, device="cpu", verbose=False)[0]
        probs = [float(p) for p in res.probs.data.tolist()]
        top = max(range(len(probs)), key=probs.__getitem__)
        label, conf = names[top], round(probs[top], 4)
        return {
            "label": label, "confidence": conf, "probs": {names[i]: round(p, 4) for i, p in enumerate(probs)},
            "category": ai_mock.ROUTER_TO_CATEGORY.get(label, "OTHER"), "mock": False,
            "reason": f"Router classified the photo as '{label}' with confidence {conf}.",
        }
    except Exception as exc:
        log.exception("Router inference failed")
        return {**ai_mock.mock_route(data), "fallback_reason": f"inference failed: {exc}"}


def model_info() -> dict:
    st = load_all()
    models_dir = Path(os.environ.get("MODELS_DIR", "/app/models"))
    files = sorted(p.name for p in models_dir.glob("*")) if models_dir.is_dir() else []

    def entry(key, env):
        m = st[key]
        return {"loaded": m is not None, "mock": m is None, "path": os.environ.get(env) if m is not None else None,
                "task": getattr(m, "task", None), "classes": _names_list(m) if m is not None else None,
                "error": st["errors"][key]}

    det, rt = entry("detector", DET_ENV), entry("router", ROUTER_ENV)
    return {"mock": det["mock"] or rt["mock"], "detector": det, "router": rt, "device": "cpu",
            "weight_files": files, "router_labels_fallback": os.environ.get("ROUTER_LABELS")}

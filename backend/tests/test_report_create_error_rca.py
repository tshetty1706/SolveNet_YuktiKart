# RCA suite: "creating new report shows error" - POST /api/reports under many citizen scenarios
import io
import os
import random
import time
import uuid

import numpy as np
import pytest
import requests
from PIL import Image
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
SEED = "/app/seed_images"
CREATED = {"users": [], "reports": [], "tickets": []}


def _mongo():
    from dotenv import dotenv_values
    env = dotenv_values("/app/backend/.env")
    return MongoClient(env["MONGO_URL"])[env["DB_NAME"]]


def _phone():
    return random.choice("6789") + "".join(random.choice("0123456789") for _ in range(9))


def _register():
    r = requests.post(f"{BASE_URL}/api/auth/register", json={
        "name": f"TEST_rca_{uuid.uuid4().hex[:6]}", "phone": _phone(), "password": "testpass123",
        "homeLat": 19.24, "homeLng": 73.15, "consent": True}, timeout=30)
    if r.status_code != 200:
        return None, r
    CREATED["users"].append(r.json()["user"]["id"])
    return r.json()["token"], r


def _img(kind="jpg", w=1280, h=720, noise=False):
    if noise:
        arr = (np.random.rand(h, w, 3) * 255).astype("uint8")
        im = Image.fromarray(arr)
    else:
        im = Image.open(f"{SEED}/garbage_1.jpg").convert("RGB").resize((w, h))
    buf = io.BytesIO()
    fmt = {"jpg": "JPEG", "png": "PNG", "webp": "WEBP"}[kind]
    im.save(buf, fmt, quality=95) if fmt != "PNG" else im.save(buf, fmt)
    return buf.getvalue()


def _post(token, data, fields=None, fname="report.jpg"):
    f = {"lat": "19.2400", "lng": "73.1500", "accuracy": "10", "locationSource": "simulated",
         "category": "SOLID_WASTE", "text": "", "captureSource": "demo_gallery", "placeName": "TEST place"}
    f.update(fields or {})
    t0 = time.time()
    r = requests.post(f"{BASE_URL}/api/reports", headers={"Authorization": f"Bearer {token}"},
                      files={"photo": (fname, data, "image/jpeg")}, data=f, timeout=120)
    dt = time.time() - t0
    if r.status_code == 200:
        CREATED["reports"].append(r.json()["trackingId"])
        CREATED["tickets"].append(r.json()["ticketId"])
    print(f"POST /api/reports -> {r.status_code} in {dt:.1f}s: {r.text[:200]}")
    return r, dt


@pytest.fixture(scope="module")
def token():
    tok, r = _register()
    if not tok:
        pytest.skip(f"register failed {r.status_code} {r.text}")
    yield tok


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    db = _mongo()
    rids = CREATED["reports"]
    db.reports.delete_many({"id": {"$in": rids}})
    for tid in set(CREATED["tickets"]):
        tk = db.tickets.find_one({"id": tid})
        if tk and set(tk.get("reportIds", [])) <= set(rids):
            db.tickets.delete_one({"id": tid})
        elif tk:
            db.tickets.update_one({"id": tid}, {"$pull": {"reportIds": {"$in": rids}, "evidenceReports": {"reportId": {"$in": rids}}}})
    db.notifications.delete_many({"ticketId": {"$in": CREATED["tickets"]}})
    db.audit_log.delete_many({"ticketId": {"$in": CREATED["tickets"]}, "role": "citizen"})
    db.users.delete_many({"id": {"$in": CREATED["users"]}})


# Health + DB collections
def test_health_and_collections():
    r = requests.get(f"{BASE_URL}/api/health", timeout=20)
    assert r.status_code == 200 and r.json()["status"] == "ok"
    names = set(_mongo().list_collection_names())
    for c in ("reports", "tickets", "wards", "counters", "users"):
        assert c in names


# Each category with seed photos
@pytest.mark.parametrize("cat,img,text", [
    ("ROAD_DAMAGE", "pothole_single_3.jpg", ""), ("SOLID_WASTE", "garbage_1.jpg", "TEST garbage pile near gate"),
    ("DRAINAGE", "waterlogging_1.jpg", ""), ("WATER_LEAKAGE", "waterlogging_2.jpg", "TEST pipe leaking"),
    ("OTHER", "garbage_2.jpg", "TEST broken streetlight"),
])
def test_each_category(token, cat, img, text):
    data = open(f"{SEED}/{img}", "rb").read()
    r, dt = _post(token, data, {"category": cat, "text": text})
    assert r.status_code == 200, r.text
    assert r.json()["trackingId"].startswith("SLV-")


# Large / PNG / WEBP raw uploads (as if no client compression)
@pytest.mark.parametrize("kind,w,h,noise", [("jpg", 4000, 3000, True), ("png", 1600, 1200, False), ("webp", 2000, 1500, False)])
def test_formats(token, kind, w, h, noise):
    data = _img(kind, w, h, noise)
    print(f"{kind} size={len(data)/1e6:.2f}MB")
    r, dt = _post(token, data, {"category": "SOLID_WASTE"}, fname=f"p.{kind}")
    if len(data) > 8 * 1024 * 1024:
        assert r.status_code == 413
    else:
        assert r.status_code == 200, r.text


# Outside wards + bad GPS accuracy
def test_outside_wards_and_low_accuracy(token):
    data = _img("jpg", 1280, 720)
    r, _ = _post(token, data, {"lat": "28.61", "lng": "77.20", "accuracy": "500", "locationSource": "gps"})
    assert r.status_code == 200, r.text
    assert r.json()["ward"] is None
    assert "LOW_LOCATION_CONFIDENCE" in r.json()["evidenceFlags"]


# Rate limit: 11th report in an hour -> 429
def test_rate_limit_message():
    tok, reg = _register()
    if not tok:
        pytest.skip(f"register failed {reg.status_code} {reg.text}")
    data = open(f"{SEED}/pothole_single_1.jpg", "rb").read()
    codes = []
    for i in range(11):
        r, _ = _post(tok, data, {"category": "ROAD_DAMAGE", "lat": str(19.2 + i * 0.003)})
        codes.append(r.status_code)
    print("codes", codes, "last body", r.text)
    assert codes[:10] == [200] * 10
    assert codes[10] == 429
    assert "lot of reports" in r.json()["detail"]

# SolveNet Phase 1 regression tests: citizen report intake (analyze, submit, evidence flags, rate limit, validation, scoping, notifications)
import io
import os
import random

import numpy as np
import pytest
import requests
from PIL import Image, ImageFilter
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"

CIT_A = ("9100000002", "demo1234")   # API-test citizens (UI tests use 9100000001)
CIT_B = ("9100000003", "demo1234")
CIT_C = ("9100000004", "demo1234")
CIT_D = ("9100000005", "demo1234")
CIT_E = ("9100000006", "demo1234")
ADMIN = ("9200000001", "admin1234")
ADMIN_ALL = ("9200000002", "admin1234")
WORKER = ("9300000001", "worker1234")
KE = (19.24063, 73.15036)

CREATED = {"reports": [], "tickets": [], "users": []}


def _env(path, key):
    for line in open(path):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')


def hdr(creds):
    r = requests.post(f"{API}/auth/login", json={"phone": creds[0], "password": creds[1]}, timeout=20)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def sharp_jpeg(seed=None):
    rng = np.random.default_rng(seed if seed is not None else random.randint(0, 10**9))
    img = Image.fromarray(rng.integers(0, 255, (480, 640, 3), dtype=np.uint8))
    b = io.BytesIO(); img.save(b, "JPEG", quality=85)
    return b.getvalue()


def blurry_jpeg(seed=None):
    rng = np.random.default_rng(seed if seed is not None else random.randint(0, 10**9))
    img = Image.fromarray(rng.integers(0, 255, (480, 640, 3), dtype=np.uint8)).filter(ImageFilter.GaussianBlur(8))
    b = io.BytesIO(); img.save(b, "JPEG", quality=85)
    return b.getvalue()


def submit(h, data, category="ROAD_DAMAGE", lat=KE[0], lng=KE[1], accuracy=20, source="gps", text="TEST_ report"):
    form = {"lat": str(lat), "lng": str(lng), "locationSource": source, "category": category, "text": text}
    if accuracy is not None:
        form["accuracy"] = str(accuracy)
    r = requests.post(f"{API}/reports", headers=h, data=form, files={"photo": ("r.jpg", data, "image/jpeg")}, timeout=30)
    if r.status_code == 200:
        CREATED["reports"].append(r.json()["trackingId"]); CREATED["tickets"].append(r.json()["ticketId"])
    return r


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    db = MongoClient(_env("/app/backend/.env", "MONGO_URL"))[_env("/app/backend/.env", "DB_NAME")]
    for rid in CREATED["reports"]:
        rep = db.reports.find_one({"id": rid})
        if rep:
            for u in (rep.get("mediaUrl"), rep.get("originalUrl")):
                if u:
                    p = f"/app/backend/uploads/{u.rsplit('/', 1)[-1]}"
                    if os.path.exists(p):
                        os.remove(p)
        db.reports.delete_one({"id": rid})
    for tid in CREATED["tickets"]:
        db.tickets.delete_one({"id": tid})
        db.notifications.delete_many({"ticketId": tid})
        db.audit_log.delete_many({"ticketId": tid})
    for uid in CREATED["users"]:
        db.users.delete_one({"id": uid})


class TestAnalyze:
    def test_sharp_vs_blurry(self):
        h = hdr(CIT_A)
        s = requests.post(f"{API}/reports/analyze", headers=h, files={"photo": ("a.jpg", sharp_jpeg(), "image/jpeg")}).json()
        b = requests.post(f"{API}/reports/analyze", headers=h, files={"photo": ("b.jpg", blurry_jpeg(), "image/jpeg")}).json()
        assert s["lowQuality"] is False and s["blurScore"] >= 30
        assert b["lowQuality"] is True and b["blurScore"] < 30
        assert s["suggestion"]["mock"] is True and s["suggestion"]["category"] in {"ROAD_DAMAGE", "SOLID_WASTE", "DRAINAGE", "WATER_LEAKAGE", "OTHER"}

    def test_analyze_non_image_422_and_roles(self):
        h = hdr(CIT_A)
        r = requests.post(f"{API}/reports/analyze", headers=h, files={"photo": ("a.txt", b"hello", "text/plain")})
        assert r.status_code == 422
        assert requests.post(f"{API}/reports/analyze", files={"photo": ("a.jpg", sharp_jpeg(), "image/jpeg")}).status_code == 401
        assert requests.post(f"{API}/reports/analyze", headers=hdr(ADMIN), files={"photo": ("a.jpg", sharp_jpeg(), "image/jpeg")}).status_code == 403


class TestSubmit:
    def test_submit_sharp_and_admin_sees(self):
        h = hdr(CIT_A)
        r = submit(h, sharp_jpeg())
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["trackingId"].startswith("SLV-") and d["ticketId"].startswith("INC-")
        assert d["citizenStatus"] == "Pending Community Verification" and d["status"] == "NEW"
        assert d["ward"] == "Kalyan East" and d["evidenceFlags"] == [] and d["locationConfidence"] == "high"
        assert d["message"] == "Updates will appear under Notifications in this app."
        # media served
        assert requests.get(f"{BASE_URL}{d['mediaUrl']}").status_code == 200
        # admin scope
        items = requests.get(f"{API}/tickets", headers=hdr(ADMIN)).json()["items"]
        tk = next((t for t in items if t["id"] == d["ticketId"]), None)
        assert tk and tk["status"] == "NEW" and tk["priority"]["level"] in ("P1", "P2", "P3", "P4") and tk["mock"] is True
        assert "reporterId" not in tk and "evidenceReports" not in tk
        # notification
        n = requests.get(f"{API}/notifications", headers=h).json()["items"]
        note = next(x for x in n if x["ticketId"] == d["ticketId"])
        assert note["kind"] == "report_registered" and note["readAt"] is None
        assert note["payload"]["text"] == f"Issue registered. ID {d['trackingId']}. Location Kalyan East. Category Road damage. Status: Pending Community Verification."
        # mark read
        mr = requests.post(f"{API}/notifications/{note['id']}/read", headers=h).json()
        assert mr["updated"] == 1
        # mine
        mine = requests.get(f"{API}/reports/mine", headers=h).json()["items"]
        assert any(m["id"] == d["trackingId"] for m in mine)
        assert all("pHash" not in m and "mediaHash" not in m for m in mine)
        # report access
        own = requests.get(f"{API}/reports/{d['trackingId']}", headers=h)
        assert own.status_code == 200 and "pHash" not in own.json() and "mediaHash" not in own.json() and "userId" in own.json()
        assert requests.get(f"{API}/reports/{d['trackingId']}", headers=hdr(CIT_B)).status_code == 404
        assert requests.get(f"{API}/reports/{d['trackingId']}", headers=hdr(ADMIN)).status_code == 200
        assert requests.get(f"{API}/reports/{d['trackingId']}", headers=hdr(WORKER)).status_code == 403
        mine_b = requests.get(f"{API}/reports/mine", headers=hdr(CIT_B)).json()["items"]
        assert not any(m["id"] == d["trackingId"] for m in mine_b)

    def test_blurry_accepted_with_flag(self):
        r = submit(hdr(CIT_A), blurry_jpeg())
        assert r.status_code == 200
        assert "LOW_QUALITY" in r.json()["evidenceFlags"] and r.json()["lowQuality"] is True

    def test_reused_image_flag_cross_user(self):
        img = sharp_jpeg()
        r1 = submit(hdr(CIT_A), img)
        r2 = submit(hdr(CIT_B), img)
        assert r1.status_code == 200 and r2.status_code == 200
        assert "POSSIBLE_REUSED_IMAGE" not in r1.json()["evidenceFlags"]
        assert "POSSIBLE_REUSED_IMAGE" in r2.json()["evidenceFlags"]

    def test_reused_image_near_duplicate_phash(self):
        from PIL import ImageDraw
        img = Image.new("RGB", (640, 480), (random.randint(0, 255), 120, 120)); d = ImageDraw.Draw(img)
        for i in range(8):
            d.ellipse([i * 70, i * 40, i * 70 + 120, i * 40 + 90], fill=(i * 30, 200 - i * 20, random.randint(0, 255)))
        b1 = io.BytesIO(); img.save(b1, "JPEG", quality=85)
        b2 = io.BytesIO(); img.resize((480, 360)).save(b2, "JPEG", quality=80)  # re-shared copy: different sha, same phash
        r1 = submit(hdr(CIT_B), b1.getvalue())
        r2 = submit(hdr(CIT_B), b2.getvalue())
        assert r1.status_code == 200 and r2.status_code == 200
        assert "POSSIBLE_REUSED_IMAGE" in r2.json()["evidenceFlags"]

    def test_low_gps_and_outside_and_drainage_scope(self):
        h = hdr(CIT_C)
        r = submit(h, sharp_jpeg(), accuracy=80, source="simulated")
        assert r.status_code == 200 and "LOW_LOCATION_CONFIDENCE" in r.json()["evidenceFlags"] and r.json()["locationConfidence"] == "low"
        o = submit(h, sharp_jpeg(), lat=18.5204, lng=73.8567, source="simulated", accuracy=10)
        assert o.status_code == 200 and o.json()["ward"] is None
        dr = submit(h, sharp_jpeg(), category="DRAINAGE")
        assert dr.status_code == 200
        p = submit(h, sharp_jpeg(), accuracy=None, source="pin")
        assert p.status_code == 200 and p.json()["locationConfidence"] == "medium"
        ids_admin = {t["id"] for t in requests.get(f"{API}/tickets", headers=hdr(ADMIN)).json()["items"]}
        ids_all = {t["id"] for t in requests.get(f"{API}/tickets", headers=hdr(ADMIN_ALL)).json()["items"]}
        assert dr.json()["ticketId"] not in ids_admin and dr.json()["ticketId"] in ids_all
        assert o.json()["ticketId"] not in ids_admin and o.json()["ticketId"] in ids_all
        assert requests.get(f"{API}/reports/{dr.json()['trackingId']}", headers=hdr(ADMIN)).status_code == 404

    def test_other_with_text_ok(self):
        r = submit(hdr(CIT_D), sharp_jpeg(), category="OTHER", text="TEST_ broken bench")
        assert r.status_code == 200 and r.json()["category"] == "OTHER"


class TestValidation:
    def test_validation_errors(self):
        h = hdr(CIT_E)
        assert submit(h, sharp_jpeg(), category="BOGUS").status_code == 422
        assert submit(h, sharp_jpeg(), category="OTHER", text="ab").status_code == 422
        assert submit(h, sharp_jpeg(), lat=95).status_code == 422
        assert submit(h, sharp_jpeg(), lng=200).status_code == 422
        assert submit(h, b"not an image").status_code == 422
        assert submit(h, sharp_jpeg(), source="satellite").status_code == 422
        assert submit(h, sharp_jpeg(), accuracy=-5).status_code == 422

    def test_role_errors(self):
        assert submit(hdr(ADMIN), sharp_jpeg()).status_code == 403
        assert submit(hdr(WORKER), sharp_jpeg()).status_code == 403
        assert submit({}, sharp_jpeg()).status_code == 401
        assert requests.get(f"{API}/reports/mine", headers=hdr(ADMIN)).status_code == 403


class TestRateLimit:
    def test_11th_report_429(self):
        phone = "8" + "".join(random.choice("0123456789") for _ in range(9))
        r = requests.post(f"{API}/auth/register", json={"name": "TEST_ratelimit", "phone": phone, "password": "testpass123",
                                                         "homeLat": KE[0], "homeLng": KE[1], "consent": True}, timeout=20)
        if r.status_code == 429:
            pytest.skip("signup rate limit reached")
        assert r.status_code == 200, r.text
        CREATED["users"].append(r.json()["user"]["id"])
        h = {"Authorization": f"Bearer {r.json()['token']}"}
        for i in range(10):
            assert submit(h, sharp_jpeg()).status_code == 200, i
        r11 = submit(h, sharp_jpeg())
        assert r11.status_code == 429
        assert "wait" in r11.json()["detail"].lower()

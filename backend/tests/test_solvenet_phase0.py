# SolveNet Phase 0 regression tests: health, auth (login/register/lockout/rate-limit), tickets scope, seed, AI mock, worker, wards, Mongo indexes
import os
import random
import uuid

import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"

CITIZEN = ("9100000001", "demo1234")
ADMIN = ("9200000001", "admin1234")
ADMIN_ALL = ("9200000002", "admin1234")
WORKER = ("9300000001", "worker1234")


def _env(path, key):
    for line in open(path):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')


def rand_phone():
    return "7" + "".join(random.choice("0123456789") for _ in range(9))


def rand_ip():
    return f"10.{random.randint(1, 254)}.{random.randint(1, 254)}.{random.randint(1, 254)}"


def login(phone, pw):
    return requests.post(f"{API}/auth/login", json={"phone": phone, "password": pw}, timeout=20)


def token(creds):
    r = login(*creds)
    assert r.status_code == 200, r.text
    return r.json()["token"]


def hdr(creds):
    return {"Authorization": f"Bearer {token(creds)}"}


def reg_body(**kw):
    b = {"name": "TEST_user", "phone": rand_phone(), "password": "testpass123", "homeLat": 19.2402,
         "homeLng": 73.15, "consent": True, "optedInForNearby": True}
    b.update(kw)
    return b


def register(body, ip=None):
    return requests.post(f"{API}/auth/register", json=body, headers={"X-Forwarded-For": ip or rand_ip()}, timeout=20)


def no_hash(obj):
    s = str(obj)
    return "passwordHash" not in s and "$2b$" not in s


# Health
def test_health():
    r = requests.get(f"{API}/health", timeout=20)
    assert r.status_code == 200 and r.json()["status"] == "ok"


# Login
@pytest.mark.parametrize("creds,role", [(CITIZEN, "citizen"), (ADMIN, "admin"), (ADMIN_ALL, "admin"), (WORKER, "worker")])
def test_login_demo(creds, role):
    r = login(*creds)
    assert r.status_code == 200
    d = r.json()
    assert d["user"]["role"] == role and isinstance(d["token"], str) and no_hash(d)
    if creds == ADMIN:
        assert d["user"]["adminScope"] == {"department": "Roads & Traffic", "ward": "Kalyan East"}
    if creds == ADMIN_ALL:
        assert d["user"]["adminScope"] == "all"


def test_me_and_notifications():
    h = hdr(CITIZEN)
    me = requests.get(f"{API}/me", headers=h).json()
    assert me["phone"] == CITIZEN[0] and no_hash(me)
    n = requests.get(f"{API}/notifications", headers=h)
    assert n.status_code == 200 and "unread" in n.json()


# Registration
def test_register_ward_detect_and_duplicate():
    b = reg_body()
    r = register(b)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["user"]["ward"] == "Kalyan East" and d["user"]["role"] == "citizen" and no_hash(d)
    assert d["user"]["homePin"] == {"lat": 19.2402, "lng": 73.15}
    assert login(b["phone"], b["password"]).status_code == 200
    r2 = register(b)
    assert r2.status_code == 409


def test_register_validation():
    assert register(reg_body(password="short1")).status_code == 422
    assert register(reg_body(consent=False)).status_code == 422
    assert register(reg_body(phone="5123456789")).status_code == 422
    assert register(reg_body(phone="91000")).status_code == 422


def test_register_outside_ward_null():
    r = register(reg_body(homeLat=28.6, homeLng=77.2))
    assert r.status_code == 200 and r.json()["user"]["ward"] is None


# Lockout on throwaway user
def test_login_lockout_throwaway():
    b = reg_body()
    assert register(b).status_code == 200
    codes = [login(b["phone"], "wrongpass!").status_code for _ in range(10)]
    assert codes == [401] * 10, codes
    assert login(b["phone"], "wrongpass!").status_code == 429
    assert login(b["phone"], b["password"]).status_code == 429  # locked even with correct password


# Sign-up rate limit (per IP, uses a fixed fake XFF)
def test_signup_rate_limit():
    ip = rand_ip()
    codes = [register(reg_body(), ip=ip).status_code for _ in range(6)]
    assert codes[:5] == [200] * 5 and codes[5] == 429, codes


# Tickets scope
def test_tickets_scope():
    r = requests.get(f"{API}/tickets", headers=hdr(ADMIN))
    items = r.json()["items"]
    seeded = [t for t in items if int(t["id"].split("-")[1]) <= 1015]  # Phase 1 adds citizen tickets INC-1016+
    assert len(seeded) == 7
    assert all(t["primaryCategory"] == "ROAD_DAMAGE" and t["department"] == "Roads & Traffic" and t["ward"] == "Kalyan East" for t in items)
    all_items = requests.get(f"{API}/tickets", headers=hdr(ADMIN_ALL)).json()["items"]
    assert len([t for t in all_items if int(t["id"].split("-")[1]) <= 1015]) == 15 and no_hash(all_items)
    assert all(t["mock"] is True for t in all_items)
    assert all("reporterId" not in t and "_id" not in t for t in all_items)


def test_tickets_forbidden():
    assert requests.get(f"{API}/tickets", headers=hdr(CITIZEN)).status_code == 403
    assert requests.get(f"{API}/tickets", headers=hdr(WORKER)).status_code == 403
    assert requests.get(f"{API}/tickets").status_code == 401
    assert requests.get(f"{API}/tickets", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_ticket_get_scope():
    assert requests.get(f"{API}/tickets/INC-1002", headers=hdr(ADMIN)).status_code == 404  # water, out of scope
    r = requests.get(f"{API}/tickets/INC-1002", headers=hdr(ADMIN_ALL))
    assert r.status_code == 200 and r.json()["id"] == "INC-1002"


# Seed checks
def test_seed_tickets():
    t = {x["id"]: x for x in requests.get(f"{API}/tickets", headers=hdr(ADMIN_ALL)).json()["items"]}
    assert t["INC-1001"]["priority"]["level"] == "P1" and "Rule (a)" in (t["INC-1001"]["priority"]["safetyRule"] or "")
    assert t["INC-1002"]["priority"]["level"] == "P1" and "Rule (b)" in (t["INC-1002"]["priority"]["safetyRule"] or "")
    assert t["INC-1003"]["priority"]["level"] == "P1"
    assert t["INC-1004"]["priority"]["level"] in ("P3", "P4")
    assert t["INC-1005"]["evidenceStatus"] == "REVIEW_REQUIRED"
    assert t["INC-1006"]["flaggedForReview"] is True
    assert t["INC-1007"]["status"] == "DISPUTED"
    assert t["INC-1008"]["status"] == "PENDING_CLOSURE_APPROVAL"


# AI mock
def test_ai_mock():
    h = hdr(CITIZEN)
    f = b"TEST_image_bytes_123"
    d1 = requests.post(f"{API}/ai/detect", headers=h, files={"file": ("a.jpg", f, "image/jpeg")}).json()
    d2 = requests.post(f"{API}/ai/detect", headers=h, files={"file": ("b.jpg", f, "image/jpeg")}).json()
    assert d1["mock"] is True and d1 == d2
    r1 = requests.post(f"{API}/ai/route", headers=h, files={"file": ("a.jpg", f, "image/jpeg")}).json()
    r2 = requests.post(f"{API}/ai/route", headers=h, files={"file": ("a.jpg", f, "image/jpeg")}).json()
    assert r1["mock"] is True and r1 == r2 and r1["label"] in ("garbage", "other", "pothole", "waterlogging")
    nofile = requests.post(f"{API}/ai/detect", headers=h)
    assert nofile.status_code == 200 and nofile.json()["mock"] is True
    assert requests.get(f"{API}/ai/model-info", headers=hdr(WORKER)).json()["mock"] is True
    assert requests.post(f"{API}/ai/detect").status_code == 401


# Worker
def test_worker_tasks():
    r = requests.get(f"{API}/worker/tasks", headers=hdr(WORKER))
    ids = [t["id"] for t in r.json()["items"]]
    assert sorted(ids) == ["INC-1008", "INC-1012"]
    totals = [t["priority"]["total"] for t in r.json()["items"]]
    assert totals == sorted(totals, reverse=True)
    assert requests.get(f"{API}/worker/tasks", headers=hdr(CITIZEN)).status_code == 403


# Wards
def test_wards_detect():
    assert requests.get(f"{API}/wards/detect", params={"lat": 19.2402, "lng": 73.15}).json()["ward"] == "Kalyan East"
    assert requests.get(f"{API}/wards/detect", params={"lat": 19.19, "lng": 72.97}).json()["ward"] == "Thane"
    assert requests.get(f"{API}/wards/detect", params={"lat": 28.6, "lng": 77.2}).json()["ward"] is None
    assert requests.get(f"{API}/wards/detect", params={"lat": 200, "lng": 0}).status_code == 422


def test_public_config():
    d = requests.get(f"{API}/config/public").json()
    assert len(d["demoAccounts"]) == 4


# Mongo
def test_mongo_collections_and_indexes():
    db = MongoClient(_env("/app/backend/.env", "MONGO_URL"))[_env("/app/backend/.env", "DB_NAME")]
    names = set(db.list_collection_names())
    for c in ["users", "reports", "tickets", "wards", "pois", "workers", "votes", "closures", "notifications",
              "auth_attempts", "audit_log", "mapping_errors"]:
        assert c in names, f"missing collection {c}"
    for coll, field in [("users", "homePin"), ("reports", "location"), ("tickets", "location"),
                        ("wards", "geometry"), ("pois", "location")]:
        keys = [dict(ix["key"]) for ix in db[coll].list_indexes()]
        assert any(k.get(field) == "2dsphere" for k in keys), f"{coll}.{field} lacks 2dsphere"
    assert db.wards.count_documents({}) == 4 and db.pois.count_documents({}) == 20 and db.workers.count_documents({}) == 6
    assert db.users.count_documents({"demo": True, "role": "citizen"}) == 8

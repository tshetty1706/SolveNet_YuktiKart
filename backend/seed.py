"""Demo seed data (brief section 12). Upsert-only: nothing is ever hard-deleted."""
import logging
from pathlib import Path
from datetime import datetime, timedelta, timezone

import bcrypt

import config
import routing_text
from geo import CENTRE, haversine_m, offset, point, rect_polygon

log = logging.getLogger(__name__)

SEED_IMG_DIR = Path(__file__).resolve().parent.parent / "seed_images"
SEED_PHOTOS = {
    1001: "pothole_single_1.jpg", 1003: "pothole_cluster_1.jpg", 1005: "pothole_cluster_3.jpg", 1006: "pothole_single_2.jpg",
    1007: "pothole_single_3.jpg", 1008: "pothole_single_4.jpg", 1009: "pothole_single_1.jpg", 1012: "pothole_single_2.jpg",
    1013: "pothole_cluster_2.jpg", 1004: "garbage_1.jpg", 1010: "garbage_2.jpg", 1014: "garbage_3.jpg", 1011: "waterlogging_1.jpg",
}

DEPT = {
    "ROAD_DAMAGE": "Roads & Traffic",
    "WATER_LEAKAGE": "Water Supply (Hydraulic)",
    "DRAINAGE": "Drainage & Stormwater",
    "SOLID_WASTE": "Solid Waste & Sanitation",
    "OTHER": "General Maintenance",
}
DEMO_CITIZEN_PW = "demo1234"
DEMO_ADMIN_PW = "admin1234"
DEMO_WORKER_PW = "worker1234"

WARDS = [
    ("Kalyan East", rect_polygon(73.13, 19.16, 73.19, 19.28)),
    ("Kalyan West", rect_polygon(73.06, 19.23, 73.13, 19.28)),
    ("Dombivli", rect_polygon(73.06, 19.16, 73.13, 19.23)),
    ("Thane", rect_polygon(72.94, 19.16, 73.06, 19.28)),
]


def _c(dx, dy):
    return offset(CENTRE[0], CENTRE[1], dx, dy)


POIS = [
    ("Holy Cross School", "school", _c(38, 48)),
    ("Saraswati Vidyalaya", "school", _c(38, -62)),
    ("Kalyan Nursing Hospital", "hospital", _c(60, 25)),
    ("Kalyan East Market", "market", _c(90, -80)),
    ("Kalyan Railway Station (East)", "station", (19.2352, 73.1335)),
    ("Chikanghar Junction", "junction", (19.2480, 73.1620)),
    ("Tisgaon Naka Junction", "junction", (19.2280, 73.1700)),
    ("Rukminibai Hospital", "hospital", (19.2495, 73.1180)),
    ("Agra Road Market", "market", (19.2400, 73.1230)),
    ("St. Joseph High School", "school", (19.2610, 73.1020)),
    ("Durgadi Junction", "junction", (19.2540, 73.1250)),
    ("Thane Civil Hospital", "hospital", (19.1903, 72.9700)),
    ("Thane Railway Station", "station", (19.1860, 72.9750)),
    ("Jambli Naka Market", "market", (19.1800, 72.9680)),
    ("Kopri Municipal School", "school", (19.1850, 72.9800)),
    ("Gokhale Road Junction", "junction", (19.1770, 72.9720)),
    ("Dombivli Railway Station", "station", (19.2183, 73.0868)),
    ("Shastri Nagar Hospital", "hospital", (19.2150, 73.0900)),
    ("Phadke Road Market", "market", (19.2170, 73.0880)),
    ("Model English School", "school", (19.2200, 73.0950)),
]

WORKERS = [
    ("w1", "Rahul M.", "Kalyan East", "Roads & Traffic"),
    ("w2", "Imran S.", "Kalyan East", "Drainage & Stormwater"),
    ("w3", "Sunita K.", "Kalyan East", "Solid Waste & Sanitation"),
    ("w4", "Prakash D.", "Kalyan West", "Roads & Traffic"),
    ("w5", "Vikram N.", "Thane", "Roads & Traffic"),
    ("w6", "Meena P.", "Dombivli", "Drainage & Stormwater"),
]

CITIZENS = [
    ("Asha Patil", "9100000001", (0, 0)),
    ("Rohan Deshmukh", "9100000002", (12, -8)),
    ("Meera Kulkarni", "9100000003", (-15, 10)),
    ("Sanjay Shinde", "9100000004", (8, 18)),
    ("Farah Shaikh", "9100000005", (-10, -18)),
    ("Vikas Jadhav", "9100000006", (20, 12)),
    ("Nisha Gupta", "9100000007", (-22, -5)),
    ("Imran Qureshi", "9100000008", (5, -25)),
]

# key, loc(offset|abs), ward, cat, status, text, urgency, det(count,cov,conf), router(label,conf), extra, confirms, fakes, hrs_ago, worker
T = [
    dict(n=1001, loc=(32, 55), cat="ROAD_DAMAGE", status="CONFIRMED", text="Severe pothole outside the school gate", urg="HIGH",
         det=(2, 0.17, 0.91), extra=2, conf=5, fake=0, hrs=30),
    dict(n=1002, loc=(45, 15), cat="WATER_LEAKAGE", status="NEW", text="Pipe burst near hospital, water gushing on the road", urg="CRITICAL",
         det=None, extra=0, conf=2, fake=0, hrs=3, textonly=True),
    dict(n=1003, loc=(32, -55), cat="ROAD_DAMAGE", status="NEW", text="Dangerous potholes all across the lane near school", urg="CRITICAL",
         det=(6, 0.19, 0.93), extra=3, conf=4, fake=0, hrs=6),
    dict(n=1004, loc=(-60, -20), cat="SOLID_WASTE", status="CONFIRMED", text="Small garbage heap", urg="LOW",
         det=None, router=("garbage", 0.55), extra=0, conf=50, fake=0, hrs=96),
    dict(n=1005, loc=(-10, -25), cat="DRAINAGE", cats=["DRAINAGE", "ROAD_DAMAGE"], status="NEW", text="naala overflow near lane",
         urg="MEDIUM", det=(3, 0.09, 0.88), router=("waterlogging", 0.52), extra=0, conf=0, fake=0, hrs=5, conflict=True),
    dict(n=1006, loc=(64, 0), cat="ROAD_DAMAGE", status="NEW", text="Pothole on service road", urg="MEDIUM",
         det=(1, 0.07, 0.80), extra=0, conf=1, fake=2, hrs=40, review=True),
    dict(n=1007, loc=(-64, 0), cat="ROAD_DAMAGE", status="DISPUTED", text="Pothole near bus stop", urg="MEDIUM",
         det=(1, 0.08, 0.84), extra=1, conf=3, fake=0, hrs=200, worker="w1", closure="DISPUTED"),
    dict(n=1008, loc=(-32, 55), cat="ROAD_DAMAGE", status="PENDING_CLOSURE_APPROVAL", text="Deep pothole, bikes skidding", urg="HIGH",
         det=(2, 0.10, 0.89), extra=1, conf=2, fake=0, hrs=120, worker="w1", closure="PENDING"),
    dict(n=1009, loc=(-40, 10), cat="ROAD_DAMAGE", status="VERIFIED_CLOSED", text="Pothole repaired last week", urg="MEDIUM",
         det=(1, 0.06, 0.82), extra=0, conf=2, fake=0, hrs=260, worker="w1", closure="VERIFIED", fixed_days=3),
    dict(n=1010, loc=(20, -25), cat="SOLID_WASTE", status="VERIFIED_BY_REPORTER", text="Garbage cleared", urg="LOW",
         det=None, router=("garbage", 0.71), extra=0, conf=1, fake=0, hrs=240, worker="w3", closure="VERIFIED", fixed_days=5),
    dict(n=1011, loc=(5, 45), cat="DRAINAGE", status="IN_PROGRESS", text="Waterlogging in front of shops", urg="HIGH",
         det=None, router=("waterlogging", 0.83), extra=2, conf=3, fake=0, hrs=72, worker="w2"),
    dict(n=1012, loc=(-32, -55), cat="ROAD_DAMAGE", status="IN_PROGRESS", text="Pothole growing near junction", urg="MEDIUM",
         det=(1, 0.07, 0.78), extra=0, conf=1, fake=0, hrs=48, worker="w1"),
    dict(n=1013, abs=(19.1902, 72.9701), cat="ROAD_DAMAGE", status="NEW", text="Potholes near Civil Hospital gate", urg="HIGH",
         det=(3, 0.08, 0.86), extra=1, conf=2, fake=0, hrs=9, rep=1),
    dict(n=1014, abs=(19.2450, 73.1150), cat="SOLID_WASTE", status="NEW", text="Garbage dump on the side lane", urg="LOW",
         det=None, router=("garbage", 0.62), extra=0, conf=0, fake=0, hrs=12, rep=2),
    dict(n=1015, abs=(19.2100, 73.1000), cat="OTHER", status="NEEDS_EVIDENCE", text="Street light not working", urg="LOW",
         det=None, extra=0, conf=0, fake=0, hrs=20, textonly=True, rep=3),
]

WARD_NAMES = [w[0] for w in WARDS]


def ward_of(lat, lng):
    for name, geom in WARDS:
        ring = geom["coordinates"][0]
        if ring[0][0] <= lng <= ring[1][0] and ring[0][1] <= lat <= ring[2][1]:
            return name
    return None


def nearest_poi(lat, lng):
    best = None
    for name, typ, (plat, plng) in POIS:
        if typ not in routing_text.POI_TYPES:
            continue
        d = haversine_m(lat, lng, plat, plng)
        if best is None or d < best[2]:
            best = (name, typ, d)
    return best


def proximity_R(lat, lng):
    best, why = 0, "No school, hospital, station or market within 100 m"
    for name, typ, (plat, plng) in POIS:
        d = haversine_m(lat, lng, plat, plng)
        if typ in ("school", "hospital"):
            pts = 30 if d <= 50 else 18 if d <= 100 else 0
        else:
            pts = 12 if d <= 100 else 0
        if pts > best:
            best, why = pts, f"{typ.capitalize()} '{name}' is {round(d)} m away"
    return best, why


def severity_S(t):
    urg_pts = {"CRITICAL": 6, "HIGH": 3}.get(t["urg"], 0)
    if t["cat"] == "ROAD_DAMAGE":
        count, cov, mc = t["det"]
        cp = 8 if count == 1 else 16 if count <= 4 else 24
        cv = 10 if cov >= 0.15 else 6 if cov >= 0.06 else 0
        s = min(40, cp + cv + urg_pts) * (0.8 + 0.2 * mc)
        return round(s, 1), f"{count} pothole(s), {round(cov * 100)}% coverage, urgency {t['urg']}"
    if t.get("router"):
        rc = t["router"][1]
        return round(min(40, 12 + 10 * rc + urg_pts), 1), f"Router {t['router'][0]} {rc}, urgency {t['urg']}"
    return float(10 + urg_pts), f"Text-only category, urgency {t['urg']}"


def build_priority(t, R, R_why):
    S, S_why = severity_S(t)
    C = max(0, min(30, 3 * t["extra"] + 2 * (t["conf"] - t["fake"])))
    total = round(S + R + C)
    level = "P1" if total >= 80 else "P2" if total >= 60 else "P3" if total >= 35 else "P4"
    safety = None
    if S >= config.SAFETY_S_MIN and R >= config.SAFETY_R_MIN:
        safety = "Rule (a): critical hazard within 100 m of a school/hospital"
    elif t["urg"] == "CRITICAL" and R >= config.SAFETY_R_MIN:
        safety = "Rule (b): CRITICAL text urgency within 100 m of a school/hospital"
    if safety:
        level = "P1"
    reason = safety or f"Total {total}/100 from severity, proximity and community signals"
    return {
        "S": S, "R": R, "C": C, "total": total, "level": level, "safetyRule": safety,
        "breakdown": [
            {"part": "S", "points": S, "reason": S_why},
            {"part": "R", "points": R, "reason": R_why},
            {"part": "C", "points": C,
             "reason": f"{t['extra']} extra report(s), {t['conf']} confirms, {t['fake']} fakes"},
        ],
        "reason": reason, "seedComputed": True,
    }


def _hash(pw):
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def build_docs():
    now = datetime.now(timezone.utc)
    pw_c, pw_a, pw_w = _hash(DEMO_CITIZEN_PW), _hash(DEMO_ADMIN_PW), _hash(DEMO_WORKER_PW)
    users = []
    for i, (name, phone, (dx, dy)) in enumerate(CITIZENS, 1):
        lat, lng = _c(dx, dy)
        users.append({"id": f"u-citizen-{i}", "name": name, "role": "citizen", "phone": phone, "passwordHash": pw_c,
                      "ward": "Kalyan East", "homeWard": "Kalyan East", "homePin": point(lat, lng),
                      "homeChangedAt": None, "optedInForNearby": True, "phoneVerified": False, "demo": True,
                      "createdAt": now - timedelta(days=30)})
    users.append({"id": "u-admin-1", "name": "Anil Joshi (Roads, Kalyan East)", "role": "admin", "phone": "9200000001",
                  "passwordHash": pw_a, "adminScope": {"department": "Roads & Traffic", "ward": "Kalyan East"},
                  "optedInForNearby": False, "phoneVerified": False, "demo": True, "createdAt": now})
    users.append({"id": "u-admin-all", "name": "Commissioner View (all wards)", "role": "admin", "phone": "9200000002",
                  "passwordHash": pw_a, "adminScope": "all", "optedInForNearby": False, "phoneVerified": False,
                  "demo": True, "createdAt": now})
    users.append({"id": "u-worker-1", "name": "Rahul M.", "role": "worker", "phone": "9300000001", "passwordHash": pw_w,
                  "workerId": "w1", "ward": "Kalyan East", "optedInForNearby": False, "phoneVerified": False,
                  "demo": True, "createdAt": now})

    tickets, reports, votes, closures = [], [], [], []
    for idx, t in enumerate(T):
        lat, lng = t["abs"] if "abs" in t else _c(*t["loc"])
        ward = ward_of(lat, lng)
        R, R_why = proximity_R(lat, lng)
        pr = build_priority(t, R, R_why)
        poi = nearest_poi(lat, lng)
        npoi = {"name": poi[0], "type": poi[1], "distanceM": round(poi[2])} if poi and poi[2] <= 100 else None
        place = routing_text.place_name(npoi, ward)
        rep_idx = t.get("rep", idx % 8) if "rep" in t else idx % 8
        reporter = users[rep_idx]
        tid, rid = f"INC-{t['n']}", f"SLV-{10000 + t['n'] - 1000}"
        created = now - timedelta(hours=t["hrs"])
        label = {"ROAD_DAMAGE": "pothole", "SOLID_WASTE": "garbage", "DRAINAGE": "waterlogging",
                 "WATER_LEAKAGE": "pipe burst", "OTHER": "street light"}[t["cat"]]
        det = t["det"]
        if det:
            ai = {"detector": {"count": det[0], "coverage": det[1], "max_confidence": det[2]},
                  "router": None, "count": det[0], "coverage": det[1], "mock": False, "seeded": True}
        elif t.get("router"):
            ai = {"detector": None, "router": {"label": t["router"][0], "confidence": t["router"][1]},
                  "count": 0, "coverage": 0, "mock": False, "seeded": True}
        else:
            ai = {"detector": None, "router": None, "count": 0, "coverage": 0, "mock": False, "seeded": True}
        if det and t.get("router"):
            ai["router"] = {"label": t["router"][0], "confidence": t["router"][1]}
        reasons = [pr["breakdown"][0]["reason"]]
        why = f"Seeded demo values: {reasons[0]}. {pr['reason']}."
        if t.get("conflict"):
            fusion = "TEXT_IMAGE_CATEGORY_CONFLICT: text says drainage but detector found >=2 potholes at >=0.85"
            ev_status = "REVIEW_REQUIRED"
        elif t.get("textonly"):
            fusion = "Text-only category, needs admin confirmation"
            ev_status = "TEXT_BASED"
        else:
            fusion = "Full Agreement: text and image agree"
            ev_status = "OK"
        dept = DEPT[t["cat"]]
        photo = SEED_PHOTOS.get(t["n"])
        photo_url = f"/api/seed-images/{photo}" if photo and (SEED_IMG_DIR / photo).is_file() else None
        photo_label = None if photo_url else f"Placeholder – {label}"
        reports.append({
            "id": rid, "userId": reporter["id"], "ticketId": tid, "createdAt": created, "capturedAt": created,
            "mediaUrl": photo_url, "photoLabel": photo_label, "mediaHash": None, "pHash": None, "blurScore": None,
            "captureSource": "seeded", "location": point(lat, lng), "locationAccuracyM": 12, "locationSource": "simulated",
            "text": t["text"], "aiResult": ai,
            "textResult": {"categories": t.get("cats", [t["cat"]]), "urgency": t["urg"], "flags": []},
            "fusionReason": fusion, "evidenceStatus": ev_status,
            "evidenceReason": "Seeded demo values", "demo": True})
        status = t["status"]
        tk = {
            "id": tid, "categories": t.get("cats", [t["cat"]]), "primaryCategory": t["cat"], "department": dept,
            "ward": ward, "location": point(lat, lng), "placeName": place, "reportIds": [rid],
            "evidenceReports": [{"reportId": rid, "userId": reporter["id"], "photoUrl": photo_url,
                                 "photoLabel": photo_label, "text": t["text"], "timestamp": created}],
            "otherReportsCount": t["extra"], "status": status, "priority": pr, "possibleDuplicateOf": None,
            "flaggedForReview": bool(t.get("review")), "hiddenFromFeed": False, "reviewDecision": None,
            "assignedWorkerId": t.get("worker"), "reporterId": reporter["id"],
            "voteSummary": {"confirms": t["conf"], "fakes": t["fake"]},
            "evidenceStatus": ev_status, "aiResult": ai, "aiWhy": why,
            "severityReason": reasons[0], "duplicateReason": "No open same-category ticket within 30 m",
            "routingReason": routing_text.routing_reason(t["cat"], dept, ward), "wardReason": routing_text.ward_reason(ward),
            "nearestPoi": npoi,
            "fusionReason": fusion, "photoLabel": photo_label, "mediaUrl": photo_url, "text": t["text"],
            "createdAt": created, "updatedAt": now - timedelta(hours=max(1, t["hrs"] // 3)), "demo": True,
        }
        if t.get("fixed_days"):
            tk["fixedAt"] = now - timedelta(days=t["fixed_days"])
        tickets.append(tk)
        if t.get("closure"):
            closures.append({
                "ticketId": tid, "workerId": t.get("worker"), "photoUrl": None, "photoLabel": "Placeholder – closure photo",
                "gps": point(lat, lng), "timestamp": now - timedelta(days=2),
                "autoCheck": {"gpsDistanceM": 8, "defectPersists": False, "blurScore": 120, "result": "PASS",
                              "reason": "MOCK check: no defect detected, GPS within 50 m"},
                "adminDecision": None if t["closure"] == "PENDING" else "APPROVED",
                "windowStart": None if t["closure"] == "PENDING" else now - timedelta(days=7),
                "windowEnd": None if t["closure"] == "PENDING" else now,
                "finalStatus": status if t["closure"] != "PENDING" else None,
                "finalReason": ("Reporter said fixed but neighbours said not fixed (split decision) → Escalated"
                                if t["closure"] == "DISPUTED" else None),
                "demo": True})
    by_id = {tk["id"]: tk for tk in tickets}

    def add_votes(tid, entries):
        tk = by_id[tid]
        lat, lng = tk["location"]["coordinates"][1], tk["location"]["coordinates"][0]
        for voter_i, val in entries:
            u = users[voter_i]
            vlat, vlng = u["homePin"]["coordinates"][1], u["homePin"]["coordinates"][0]
            votes.append({"ticketId": tid, "voterId": u["id"], "phase": "report", "value": val, "channel": "feed",
                          "distanceM": round(haversine_m(lat, lng, vlat, vlng)), "createdAt": tk["createdAt"], "demo": True})

    add_votes("INC-1002", [(0, "confirm"), (1, "confirm")])
    add_votes("INC-1006", [(2, "confirm"), (3, "fake"), (4, "fake")])

    workers = []
    for wid, name, ward, dept in WORKERS:
        active = sum(1 for tk in tickets if tk["assignedWorkerId"] == wid
                     and tk["status"] in ("IN_PROGRESS", "PENDING_CLOSURE_APPROVAL"))
        workers.append({"id": wid, "name": name, "ward": ward, "department": dept, "activeTasks": active})
    wards = [{"name": n, "geometry": g} for n, g in WARDS]
    pois = [{"name": n, "type": t, "location": point(la, ln)} for n, t, (la, ln) in POIS]
    return dict(users=users, tickets=tickets, reports=reports, votes=votes, closures=closures,
                workers=workers, wards=wards, pois=pois)


async def seed_all(db, actor="system"):
    d = build_docs()
    for u in d["users"]:
        await db.users.replace_one({"id": u["id"]}, u, upsert=True)
    for coll, key in (("tickets", "id"), ("reports", "id"), ("workers", "id"), ("wards", "name"), ("pois", "name")):
        for doc in d[coll]:
            await db[coll].replace_one({key: doc[key]}, doc, upsert=True)
    for v in d["votes"]:
        await db.votes.replace_one({"ticketId": v["ticketId"], "voterId": v["voterId"], "phase": v["phase"]}, v, upsert=True)
    for c in d["closures"]:
        await db.closures.replace_one({"ticketId": c["ticketId"]}, c, upsert=True)
    await db.audit_log.insert_one({"actor": actor, "role": "system", "action": "demo_seed", "ticketId": None,
                                   "oldValue": None, "newValue": {"tickets": len(d["tickets"])},
                                   "reason": "Demo data loaded", "ts": datetime.now(timezone.utc)})
    log.info("Seeded demo data: %d tickets, %d users", len(d["tickets"]), len(d["users"]))
    return {"tickets": len(d["tickets"]), "users": len(d["users"]), "pois": len(d["pois"]), "workers": len(d["workers"])}

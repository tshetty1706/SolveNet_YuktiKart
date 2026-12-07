import asyncio
import logging
import os
from contextlib import suppress
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from urllib.parse import urlparse
from dotenv import load_dotenv
import uuid

from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.staticfiles import StaticFiles
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, GEOSPHERE, IndexModel
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import ai_models  # noqa: E402
import admin_actions  # noqa: E402
import closure  # noqa: E402
import finalize  # noqa: E402
import analytics  # noqa: E402
import dedupe  # noqa: E402
import fusion  # noqa: E402
import neighbours  # noqa: E402
import priority  # noqa: E402
import routing  # noqa: E402
import config  # noqa: E402
import report_service  # noqa: E402
import seed  # noqa: E402
from text_engine import analyze_text  # noqa: E402
from auth_service import AuthService  # noqa: E402

MONGO_URI = os.environ.get("MONGO_ATLAS_URL") or os.environ["MONGO_URL"]
client = AsyncIOMotorClient(MONGO_URI, tz_aware=True)
db = client[os.environ["DB_NAME"]]
auth = AuthService(db)
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("phone", ASCENDING)], name="phone_unique", unique=True),
        IndexModel([("homePin", GEOSPHERE)], name="homePin_2dsphere"),
    ],
    "reports": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("location", GEOSPHERE)], name="location_2dsphere"),
        IndexModel([("ticketId", ASCENDING)], name="ticketId"),
        IndexModel([("userId", ASCENDING), ("createdAt", DESCENDING)], name="user_created"),
    ],
    "tickets": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("location", GEOSPHERE)], name="location_2dsphere"),
        IndexModel([("department", ASCENDING), ("ward", ASCENDING), ("status", ASCENDING)], name="scope_status"),
        IndexModel([("createdAt", DESCENDING)], name="created_desc"),
    ],
    "wards": [
        IndexModel([("name", ASCENDING)], name="name", unique=True),
        IndexModel([("geometry", GEOSPHERE)], name="geometry_2dsphere"),
    ],
    "pois": [
        IndexModel([("name", ASCENDING)], name="name", unique=True),
        IndexModel([("location", GEOSPHERE)], name="location_2dsphere"),
    ],
    "workers": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("ward", ASCENDING)], name="ward"),
    ],
    "votes": [
        IndexModel([("ticketId", ASCENDING), ("voterId", ASCENDING), ("phase", ASCENDING)], name="vote_unique", unique=True),
    ],
    "closures": [IndexModel([("ticketId", ASCENDING)], name="ticketId"), IndexModel([("id", ASCENDING)], name="id", unique=True, sparse=True)],
    "notifications": [
        IndexModel([("userId", ASCENDING), ("createdAt", DESCENDING)], name="user_created"),
        IndexModel([("userId", ASCENDING), ("ticketId", ASCENDING), ("kind", ASCENDING)], name="user_ticket_kind"),
    ],
    "auth_attempts": [IndexModel([("key", ASCENDING), ("kind", ASCENDING)], name="key_kind", unique=True)],
    "audit_log": [
        IndexModel([("ticketId", ASCENDING), ("ts", DESCENDING)], name="ticket_ts"),
    ],
    "mapping_errors": [
        IndexModel([("originalDepartment", ASCENDING), ("correctDepartment", ASCENDING)], name="dept_pair"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


async def initial_seed() -> None:
    host = urlparse(MONGO_URI).hostname or "unknown"
    logger.info("MongoDB host: %s | database: %s", host, db.name)
    await ensure_indexes()
    await report_service.ensure_counters(db)
    try:
        await asyncio.to_thread(ai_models.load_all)
    except Exception:
        logger.exception("AI model loading failed, continuing with MOCK AI")
    if await db.tickets.count_documents({}, limit=1) == 0:
        await seed.seed_all(db)
    async for t in db.tickets.find({"priority.level": "UNRANKED"}, {"_id": 0}):
        await priority.recompute_priority(db, t)


app = FastAPI(title="SolveNet")
api = APIRouter(prefix="/api")


def client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for")
    return fwd.split(",")[-1].strip() if fwd else (request.client.host if request.client else "unknown")


def public_user(u: dict) -> dict:
    out = {k: v for k, v in u.items() if k not in ("passwordHash", "_id")}
    pin = out.pop("homePin", None)
    if pin:
        out["homePin"] = {"lat": pin["coordinates"][1], "lng": pin["coordinates"][0]}
    return out


async def current_user(request: Request) -> dict:
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        raise HTTPException(401, "Not logged in.")
    payload = auth.decode_token(header[7:])
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(401, "Account no longer exists.")
    return user


def require_role(*roles):
    async def dep(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "You do not have access to this screen.")
        return user
    return dep


def scope_filter(admin: dict) -> dict:
    sc = admin.get("adminScope")
    if sc == "all" or not sc:
        return {}
    return {"department": sc["department"], "ward": sc["ward"]}


def ticket_out(tk: dict) -> dict:
    loc = tk["location"]["coordinates"]
    out = {k: v for k, v in tk.items() if k not in ("_id", "location", "reporterId", "evidenceReports")}
    out["lat"], out["lng"] = loc[1], loc[0]
    out["reportCount"] = 1 + int(tk.get("otherReportsCount") or 0)
    out["seeded"] = bool(tk.get("aiResult", {}).get("seeded"))
    out["reports"] = [{k: e.get(k) for k in ("reportId", "photoUrl", "photoLabel", "text", "timestamp", "duplicateReason", "distanceM", "extra")}
                      for e in (tk.get("evidenceReports") or [])[:30]]
    out["mock"] = bool(tk.get("aiResult", {}).get("mock", True))
    out["actions"] = admin_actions.allowed_actions(tk)
    return out


async def detect_ward(lat: float, lng: float) -> Optional[str]:
    w = await db.wards.find_one(
        {"geometry": {"$geoIntersects": {"$geometry": {"type": "Point", "coordinates": [lng, lat]}}}}, {"_id": 0, "name": 1})
    return w["name"] if w else None


class RegisterBody(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    phone: str
    password: str
    homeLat: float = Field(ge=-90, le=90)
    homeLng: float = Field(ge=-180, le=180)
    consent: bool
    optedInForNearby: bool = True


class LoginBody(BaseModel):
    phone: str
    password: str


@api.get("/health")
async def health():
    await db.command("ping")
    return {"status": "ok", "demoMode": config.DEMO_MODE}


@api.get("/config/public")
async def public_cfg():
    out = {"config": config.public_config(), "demoAccounts": []}
    if config.DEMO_MODE:
        out["demoAccounts"] = [
            {"role": "citizen", "label": "Citizen – Asha Patil (Kalyan East)", "phone": "9100000001", "password": seed.DEMO_CITIZEN_PW},
            {"role": "admin", "label": "Admin – Roads & Kalyan East", "phone": "9200000001", "password": seed.DEMO_ADMIN_PW},
            {"role": "admin", "label": "Admin – Commissioner (all wards)", "phone": "9200000002", "password": seed.DEMO_ADMIN_PW},
            {"role": "worker", "label": "Worker – Rahul M.", "phone": "9300000001", "password": seed.DEMO_WORKER_PW},
            {"role": "worker", "label": "Worker – Prakash D. (Roads, Kalyan West)", "phone": "9300000004", "password": seed.DEMO_WORKER_PW},
            {"role": "worker", "label": "Worker – Meena P. (Dombivli)", "phone": "9300000006", "password": seed.DEMO_WORKER_PW},
        ]
    return out


@api.get("/wards/detect")
async def wards_detect(lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180)):
    name = await detect_ward(lat, lng)
    return {"ward": name, "reason": f"Inside {name} polygon" if name else "Outside jurisdiction / manual selection"}


@api.post("/auth/register")
async def register(body: RegisterBody, request: Request):
    if not body.consent:
        raise HTTPException(422, "Please accept the privacy consent to continue.")
    ward = await detect_ward(body.homeLat, body.homeLng)
    user = await auth.register(client_ip(request), body.name, body.phone, body.password,
                               body.homeLat, body.homeLng, ward, body.optedInForNearby)
    return {"token": auth.make_token(user), "user": public_user(user)}


@api.post("/auth/login")
async def login(body: LoginBody):
    user = await auth.login(body.phone, body.password)
    return {"token": auth.make_token(user), "user": public_user(user)}


@api.get("/me")
async def me(user: dict = Depends(current_user)):
    return public_user(user)


@api.get("/notifications")
async def notifications(user: dict = Depends(current_user)):
    items = await db.notifications.find({"userId": user["id"]}, {"_id": 0}).sort("createdAt", -1).limit(50).to_list(50)
    return {"items": items, "unread": sum(1 for n in items if not n.get("readAt"))}


@api.get("/tickets")
async def list_tickets(include_merged: bool = False, admin: dict = Depends(require_role("admin"))):
    status_q = {} if include_merged else {"status": {"$ne": "MERGED"}}
    docs = await db.tickets.find({**scope_filter(admin), **status_q}, {"_id": 0}).sort("createdAt", -1).to_list(500)
    docs.sort(key=lambda t: (t["priority"]["level"] == "P1", t["priority"]["total"] if t["priority"]["total"] is not None else -1, t["createdAt"]), reverse=True)
    cids = [t["closureId"] for t in docs if t.get("closureId")]
    cls = {c["id"]: c async for c in db.closures.find({"id": {"$in": cids}}, {"_id": 0})}
    items = []
    for t in docs:
        out = ticket_out(t)
        out["closure"] = closure.closure_out(cls.get(t.get("closureId")), t)
        items.append(out)
    return {"items": items, "scope": admin.get("adminScope")}


@api.get("/tickets/{ticket_id}")
async def get_ticket(ticket_id: str, admin: dict = Depends(require_role("admin"))):
    tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
    if not tk:
        raise HTTPException(404, "Ticket not found in your scope.")
    return ticket_out(tk)


class ReasonBody(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


class MergeBody(ReasonBody):
    targetId: str


class SplitBody(ReasonBody):
    reportId: str


def clean_reason(text: str) -> str:
    r = text.strip()
    if len(r) < 3:
        raise HTTPException(422, "A reason of at least 3 characters is required.")
    return r


def is_open(tk: dict) -> bool:
    return not (tk["status"].startswith("VERIFIED") or tk["status"] in dedupe.CLOSED_STATUSES)


@api.post("/tickets/{ticket_id}/merge")
async def merge_ticket(ticket_id: str, body: MergeBody, admin: dict = Depends(require_role("admin"))):
    reason = clean_reason(body.reason)
    if body.targetId == ticket_id:
        raise HTTPException(422, "Choose a different ticket to merge into.")
    src = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
    tgt = await db.tickets.find_one({"id": body.targetId, **scope_filter(admin)}, {"_id": 0})
    if not src or not tgt:
        raise HTTPException(404, "Ticket not found in your scope.")
    if not is_open(src) or not is_open(tgt):
        raise HTTPException(409, "Only open tickets can be merged.")
    now = datetime.now(timezone.utc)
    upd = {
        "$push": {"reportIds": {"$each": src.get("reportIds", [])}, "evidenceReports": {"$each": src.get("evidenceReports", [])}},
        "$inc": {"otherReportsCount": 1 + int(src.get("otherReportsCount") or 0)},
        "$addToSet": {"categories": {"$each": src.get("categories", [])}, "evidenceFlags": {"$each": src.get("evidenceFlags", [])}},
        "$set": {"updatedAt": now, "duplicateReason": f"Admin merged {src['id']} into this ticket: {reason}"},
    }
    if src.get("evidenceStatus") == "REVIEW_REQUIRED":
        upd["$set"]["evidenceStatus"] = "REVIEW_REQUIRED"
    if tgt.get("possibleDuplicateOf") == src["id"]:
        upd["$set"]["possibleDuplicateOf"] = None
    await db.tickets.update_one({"id": tgt["id"]}, upd)
    await db.tickets.update_one({"id": src["id"]}, {"$set": {
        "status": "MERGED", "mergedInto": tgt["id"], "mergeReason": reason, "updatedAt": now,
        "duplicateReason": f"Merged into {tgt['id']}: {reason}"}})
    await db.reports.update_many({"id": {"$in": src.get("reportIds", [])}}, {"$set": {"ticketId": tgt["id"]}})
    await db.audit_log.insert_one({
        "actor": admin["id"], "role": "admin", "action": "ticket_merged", "ticketId": tgt["id"],
        "oldValue": {"mergedTicket": src["id"], "status": src["status"], "reportIds": src.get("reportIds", [])},
        "newValue": {"into": tgt["id"]}, "reason": reason, "ts": now})
    await priority.recompute_priority(db, tgt["id"])
    return ticket_out(await db.tickets.find_one({"id": tgt["id"]}, {"_id": 0}))


@api.post("/tickets/{ticket_id}/keep-separate")
async def keep_separate(ticket_id: str, body: ReasonBody, admin: dict = Depends(require_role("admin"))):
    reason = clean_reason(body.reason)
    tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
    if not tk:
        raise HTTPException(404, "Ticket not found in your scope.")
    other = tk.get("possibleDuplicateOf")
    if not other:
        raise HTTPException(409, "This ticket is not marked as a possible duplicate.")
    now = datetime.now(timezone.utc)
    await db.tickets.update_one({"id": tk["id"]}, {"$set": {
        "possibleDuplicateOf": None, "keptSeparateFrom": other, "updatedAt": now,
        "duplicateReason": f"Kept separate from {other} by an admin: {reason}"}})
    await db.audit_log.insert_one({
        "actor": admin["id"], "role": "admin", "action": "ticket_kept_separate", "ticketId": tk["id"],
        "oldValue": {"possibleDuplicateOf": other}, "newValue": {"possibleDuplicateOf": None}, "reason": reason, "ts": now})
    return ticket_out(await db.tickets.find_one({"id": tk["id"]}, {"_id": 0}))


@api.post("/tickets/{ticket_id}/split")
async def split_ticket(ticket_id: str, body: SplitBody, admin: dict = Depends(require_role("admin"))):
    reason = clean_reason(body.reason)
    tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
    if not tk:
        raise HTTPException(404, "Ticket not found in your scope.")
    if not is_open(tk):
        raise HTTPException(409, "Only open tickets can be split.")
    if body.reportId not in tk.get("reportIds", []):
        raise HTTPException(404, "That report is not part of this ticket.")
    if len(tk["reportIds"]) < 2:
        raise HTTPException(409, "This ticket has only one stored report, so there is nothing to split.")
    rep = await db.reports.find_one({"id": body.reportId}, {"_id": 0})
    if not rep:
        raise HTTPException(404, "Report not found.")
    now = datetime.now(timezone.utc)
    cat = rep.get("finalCategory") or rep.get("category") or tk["primaryCategory"]
    c = rep["location"]["coordinates"]
    gi = await routing.locate(db, c[1], c[0], cat)
    ward = gi["ward"]
    new_id = f"INC-{await report_service.next_seq(db, 'ticket')}"
    ev = next((e for e in tk.get("evidenceReports", []) if e.get("reportId") == body.reportId), None) or {
        "reportId": rep["id"], "userId": rep["userId"], "photoUrl": rep.get("mediaUrl"), "text": rep.get("text", ""), "timestamp": rep["createdAt"]}
    ev = {k: v for k, v in ev.items() if k not in ("duplicateReason", "distanceM")}
    note = f"Split from {tk['id']} by an admin: {reason}"
    ai = rep.get("aiResult") or tk.get("aiResult")
    new_tk = {
        "id": new_id, "categories": [cat], "primaryCategory": cat, "department": gi["department"], "ward": ward,
        "location": rep["location"], "placeName": gi["placeName"], "nearestPoi": gi["nearestPoi"], "reportIds": [rep["id"]],
        "evidenceReports": [ev], "otherReportsCount": 0, "status": gi["status"],
        "priority": dict(priority.UNRANKED),
        "possibleDuplicateOf": None, "flaggedForReview": False, "hiddenFromFeed": False, "reviewDecision": None,
        "assignedWorkerId": None, "reporterId": rep["userId"], "voteSummary": {"confirms": 0, "fakes": 0},
        "evidenceStatus": rep.get("evidenceStatus", "OK"), "evidenceFlags": rep.get("evidenceFlags", []),
        "evidenceReason": rep.get("evidenceReason", ""), "locationConfidence": rep.get("locationConfidence"),
        "aiResult": ai, "aiWhy": tk.get("aiWhy"), "severityReason": tk.get("severityReason"), "duplicateReason": note,
        "routingReason": gi["routingReason"], "wardReason": gi["wardReason"],
        "fusionReason": rep.get("fusionReason"), "fusionConsistency": rep.get("fusionConsistency"), "fusionCode": rep.get("fusionCode"),
        "textResult": rep.get("textResult"), "captureSource": rep.get("captureSource"), "photoLabel": None,
        "mediaUrl": rep.get("mediaUrl"), "text": rep.get("text", ""), "createdAt": now, "updatedAt": now,
    }
    await db.tickets.insert_one(dict(new_tk))
    await db.tickets.update_one({"id": tk["id"]}, {
        "$pull": {"reportIds": rep["id"], "evidenceReports": {"reportId": rep["id"]}},
        "$inc": {"otherReportsCount": -1},
        "$set": {"updatedAt": now, "duplicateReason": f"Report {rep['id']} was split off into {new_id}: {reason}"}})
    await db.reports.update_one({"id": rep["id"]}, {"$set": {"ticketId": new_id, "isChild": False, "duplicateReason": note}})
    await db.audit_log.insert_one({
        "actor": admin["id"], "role": "admin", "action": "ticket_split", "ticketId": tk["id"],
        "oldValue": {"reportIds": tk["reportIds"]}, "newValue": {"newTicketId": new_id, "reportId": rep["id"]}, "reason": reason, "ts": now})
    await priority.recompute_priority(db, tk["id"])
    await priority.recompute_priority(db, new_id)
    return {"original": ticket_out(await db.tickets.find_one({"id": tk["id"]}, {"_id": 0})),
            "created": ticket_out(await db.tickets.find_one({"id": new_id}, {"_id": 0}))}


REPORT_CATEGORIES = set(seed.DEPT)
CATEGORY_NAMES = {"ROAD_DAMAGE": "Road damage", "SOLID_WASTE": "Solid waste", "DRAINAGE": "Drainage / waterlogging",
                  "WATER_LEAKAGE": "Water leakage", "OTHER": "Other"}
CITIZEN_STATUS = {"NEW": "Pending Community Verification"}
LOCATION_SOURCES = {"gps", "pin", "simulated"}


def media_report_out(r: dict) -> dict:
    out = {k: v for k, v in r.items() if k not in ("_id", "location", "pHash", "mediaHash")}
    out["lat"], out["lng"] = r["location"]["coordinates"][1], r["location"]["coordinates"][0]
    return out


@api.post("/reports/analyze")
async def analyze_report_photo(photo: UploadFile = File(...), user: dict = Depends(require_role("citizen"))):
    data = await photo.read()
    a = report_service.analyze(data)
    reuse_id, _ = await report_service.find_reuse(db, a["sha256"], a["pHash"])
    route = await asyncio.to_thread(ai_models.route, data)
    return {
        "blurScore": a["blurScore"], "blurMin": config.BLUR_MIN, "lowQuality": a["lowQuality"],
        "possibleReuse": bool(reuse_id),
        "suggestion": {"category": route["category"], "label": route["label"], "confidence": route["confidence"],
                       "reason": route["reason"], "mock": route["mock"]},
    }


@api.post("/reports")
async def create_report(
    photo: UploadFile = File(...),
    lat: float = Form(..., ge=-90, le=90),
    lng: float = Form(..., ge=-180, le=180),
    accuracy: Optional[float] = Form(None, ge=0),
    locationSource: str = Form("gps"),
    category: str = Form(...),
    text: str = Form(""),
    capturedAt: Optional[str] = Form(None),
    captureSource: str = Form("in_app_camera"),
    placeName: str = Form(""),
    user: dict = Depends(require_role("citizen")),
):
    text = text.strip()[:500]
    place_name = placeName.strip()[:160]
    if captureSource == "demo_gallery":
        if not config.ALLOW_GALLERY_UPLOAD:
            raise HTTPException(403, "Gallery uploads are turned off. Please use the in-app camera.")
    else:
        captureSource = "in_app_camera"
    if category not in REPORT_CATEGORIES:
        raise HTTPException(422, "Please choose a valid category.")
    if category == "OTHER" and len(text) < 3:
        raise HTTPException(422, "Please describe the issue when choosing 'Other'.")
    if locationSource not in LOCATION_SOURCES:
        raise HTTPException(422, "Unknown location source.")
    if locationSource == "simulated" and not config.DEMO_MODE:
        raise HTTPException(403, "Simulated location is only available in demo mode.")
    now = datetime.now(timezone.utc)
    since = now - timedelta(hours=1)
    recent = await db.reports.count_documents({"userId": user["id"], "createdAt": {"$gte": since}})
    if recent >= config.REPORTS_PER_USER_PER_HOUR:
        raise HTTPException(429, "You have sent a lot of reports in the last hour. Please wait a little before sending more, "
                                 "so every report can be reviewed properly.")

    data = await photo.read()
    a = report_service.analyze(data)
    reuse_id, reuse_d = await report_service.find_reuse(db, a["sha256"], a["pHash"])
    orig_url, shown_url = report_service.save_media(data, a["img"])

    flags, reasons = [], []
    if a["lowQuality"]:
        flags.append("LOW_QUALITY")
        reasons.append(f"Photo looks blurry (sharpness {a['blurScore']} < {config.BLUR_MIN}). Retake suggested; report accepted.")
    if reuse_id:
        flags.append("POSSIBLE_REUSED_IMAGE")
        reasons.append(f"Photo is very similar to earlier report {reuse_id} (difference {reuse_d}). Flag only; a human decides.")
    low_loc = locationSource != "pin" and accuracy is not None and accuracy > config.GPS_MAX_ACCURACY_M
    if low_loc:
        flags.append("LOW_LOCATION_CONFIDENCE")
        reasons.append(f"GPS accuracy {round(accuracy)} m is worse than {config.GPS_MAX_ACCURACY_M} m.")
    loc_conf = "low" if low_loc else ("medium" if locationSource == "pin" else "high")

    det = await asyncio.to_thread(ai_models.detect, data)
    route = await asyncio.to_thread(ai_models.route, data)
    ai_is_mock = bool(det["mock"] or route["mock"])
    ai = {
        "detector": {"count": det["count"], "coverage": det["coverage_fraction"], "max_confidence": det["max_confidence"],
                     "boxes": det["detections"], "mock": det["mock"]},
        "router": {"label": route["label"], "confidence": route["confidence"], "probs": route["probs"], "mock": route["mock"]},
        "count": det["count"], "coverage": det["coverage_fraction"], "mock": ai_is_mock,
    }
    text_res = analyze_text(text)
    fz = fusion.fuse(text_res, bool(text), det, route, category)
    final_cat = fz["category"]
    gi = await routing.locate(db, lat, lng, final_cat)
    ward, ward_reason, dept = gi["ward"], gi["wardReason"], gi["department"]
    cat_label = CATEGORY_NAMES[final_cat]
    try:
        captured = datetime.fromisoformat(capturedAt.replace("Z", "+00:00")) if capturedAt else now
    except ValueError:
        captured = now

    rid = f"SLV-{await report_service.next_seq(db, 'report')}"
    dup, dup_d, dup_kind = await dedupe.find_duplicate(db, lat, lng, final_cat)
    merged = dup_kind == "child"
    duplicate_reason = dedupe.reason_for(dup_kind, dup, dup_d)
    tid = dup["id"] if merged else f"INC-{await report_service.next_seq(db, 'ticket')}"
    point = {"type": "Point", "coordinates": [lng, lat]}
    fusion_reason = fz["reason"]
    if fz["reviewRequired"]:
        flags.insert(0, "REVIEW_REQUIRED")
        reasons.insert(0, fusion_reason)
    ev_status = "REVIEW_REQUIRED" if fz["reviewRequired"] else ("FLAGGED" if flags else "OK")
    ev_reason = " ".join(reasons) if reasons else "No evidence-quality concerns."
    report = {
        "id": rid, "userId": user["id"], "ticketId": tid, "createdAt": now, "capturedAt": captured,
        "mediaUrl": shown_url, "originalUrl": orig_url, "mediaHash": a["sha256"], "pHash": a["pHash"],
        "blurScore": a["blurScore"], "captureSource": captureSource, "location": point, "placeName": place_name,
        "locationAccuracyM": accuracy, "locationSource": locationSource, "locationConfidence": loc_conf,
        "text": text, "aiResult": ai, "textResult": text_res, "category": category, "finalCategory": final_cat,
        "fusionReason": fusion_reason, "fusionConsistency": fz["consistency"], "fusionCode": fz["code"],
        "evidenceStatus": ev_status, "evidenceFlags": flags, "evidenceReason": ev_reason,
        "duplicateReason": duplicate_reason, "isChild": merged, "distanceToTicketM": round(dup_d, 1) if dup_d is not None else None,
    }
    ai_why = (f"{'MOCK AI' if ai_is_mock else 'AI'}: router suggests {route['label']} ({route['confidence']}); detector found {det['count']} "
              f"object(s). {fusion_reason}")
    ticket = {
        "id": tid, "categories": list(dict.fromkeys([final_cat] + text_res["categories"] + fz["alsoCategories"])),
        "primaryCategory": final_cat, "department": dept, "ward": ward,
        "location": point, "placeName": gi["placeName"], "nearestPoi": gi["nearestPoi"], "reportIds": [rid],
        "evidenceReports": [{"reportId": rid, "userId": user["id"], "photoUrl": shown_url, "text": text, "timestamp": now}],
        "otherReportsCount": 0, "status": gi["status"],
        "priority": dict(priority.UNRANKED),
        "possibleDuplicateOf": dup["id"] if dup_kind == "possible" else None, "flaggedForReview": False, "hiddenFromFeed": False, "reviewDecision": None,
        "assignedWorkerId": None, "reporterId": user["id"], "voteSummary": {"confirms": 0, "fakes": 0},
        "evidenceStatus": ev_status, "evidenceFlags": flags, "evidenceReason": ev_reason,
        "locationConfidence": loc_conf, "aiResult": ai, "aiWhy": ai_why, "severityReason": ai_why,
        "duplicateReason": duplicate_reason,
        "routingReason": gi["routingReason"],
        "wardReason": ward_reason, "fusionReason": fusion_reason, "fusionConsistency": fz["consistency"],
        "fusionCode": fz["code"], "textResult": text_res, "captureSource": captureSource, "photoLabel": None, "mediaUrl": shown_url, "text": text,
        "createdAt": now, "updatedAt": now,
    }
    place = gi["placeName"] if gi["nearestPoi"] else (ward or "outside covered wards")
    notif = {
        "id": str(uuid.uuid4()), "userId": user["id"], "ticketId": tid, "kind": "report_registered", "channel": "in_app",
        "payload": {"reportId": rid, "ticketId": tid, "place": place, "category": cat_label,
                    "text": f"Issue registered. ID {rid}. Location {place}. Category {cat_label}. "
                            f"Status: Pending Community Verification."},
        "createdAt": now, "readAt": None, "answeredAt": None,
    }
    await db.reports.insert_one(dict(report))
    if merged:
        n_reports = 2 + int(dup.get("otherReportsCount") or 0)
        upd = {
            "$push": {"reportIds": rid, "evidenceReports": {
                "reportId": rid, "userId": user["id"], "photoUrl": shown_url, "text": text, "timestamp": now,
                "duplicateReason": duplicate_reason, "distanceM": round(dup_d, 1)}},
            "$inc": {"otherReportsCount": 1},
            "$set": {"updatedAt": now, "duplicateReason": f"{n_reports} reports on this ticket. Latest: {duplicate_reason}"},
            "$addToSet": {"evidenceFlags": {"$each": flags}},
        }
        if ev_status == "REVIEW_REQUIRED":
            upd["$set"]["evidenceStatus"] = "REVIEW_REQUIRED"
        await db.tickets.update_one({"id": tid}, upd)
        report_count = n_reports
    else:
        await db.tickets.insert_one(dict(ticket))
        report_count = 1
    await priority.recompute_priority(db, tid)
    await db.notifications.insert_one(dict(notif))
    if not merged:
        await neighbours.notify_new_ticket(db, ticket)
    await db.audit_log.insert_one({
        "actor": user["id"], "role": "citizen", "action": "report_merged_into_ticket" if merged else "ticket_created", "ticketId": tid,
        "oldValue": None, "newValue": {"status": "NEW", "reportId": rid}, "reason": duplicate_reason, "ts": now})
    return {
        "trackingId": rid, "ticketId": tid, "status": dup["status"] if merged else gi["status"], "citizenStatus": CITIZEN_STATUS["NEW"],
        "merged": merged, "duplicateReason": duplicate_reason, "reportCount": report_count,
        "possibleDuplicateOf": dup["id"] if dup_kind == "possible" else None,
        "ward": ward, "wardReason": ward_reason, "nearestPoi": gi["nearestPoi"], "routingReason": gi["routingReason"],
        "placeNameFull": gi["placeName"], "category": final_cat, "categoryLabel": cat_label,
        "citizenCategory": category, "fusionReason": fusion_reason, "fusionConsistency": fz["consistency"],
        "reviewRequired": fz["reviewRequired"], "evidenceStatus": ev_status, "captureSource": captureSource,
        "placeName": place_name, "locationSource": locationSource, "locationAccuracyM": accuracy,
        "department": dept, "evidenceFlags": flags, "evidenceReason": ev_reason, "lowQuality": a["lowQuality"],
        "locationConfidence": loc_conf, "mediaUrl": shown_url,
        "message": "Updates will appear under Notifications in this app.",
    }


@api.get("/tracking/{report_id}")
async def track_report(report_id: str, user: dict = Depends(require_role("citizen"))):
    r = await db.reports.find_one({"id": report_id.strip().upper(), "userId": user["id"]}, {"_id": 0})
    if not r:
        raise HTTPException(404, "We could not find a report with that tracking ID on your account.")
    tk = await db.tickets.find_one({"id": r["ticketId"]}, {"_id": 0})
    if not tk:
        raise HTTPException(404, "This report has no ticket yet.")
    notes = await db.notifications.find({"userId": user["id"], "ticketId": tk["id"]}, {"_id": 0}).sort("createdAt", -1).limit(20).to_list(20)
    return {"ticket": ticket_out(tk), "report": media_report_out(r), "notifications": notes}


@api.get("/reports/mine")
async def my_reports(user: dict = Depends(require_role("citizen"))):
    reps = await db.reports.find({"userId": user["id"]}, {"_id": 0}).sort("createdAt", -1).limit(50).to_list(50)
    tks = {t["id"]: t async for t in db.tickets.find({"id": {"$in": [r["ticketId"] for r in reps]}}, {"_id": 0, "id": 1, "status": 1, "placeName": 1, "primaryCategory": 1})}
    items = []
    for r in reps:
        t = tks.get(r["ticketId"], {})
        items.append({"id": r["id"], "ticketId": r["ticketId"], "createdAt": r["createdAt"], "mediaUrl": r.get("mediaUrl"),
                      "photoLabel": r.get("photoLabel"), "text": r.get("text"), "status": t.get("status"),
                      "placeName": t.get("placeName"), "category": t.get("primaryCategory") or r.get("category"),
                      "evidenceFlags": r.get("evidenceFlags", [])})
    return {"items": items}


@api.get("/reports/{report_id}")
async def get_report(report_id: str, user: dict = Depends(current_user)):
    r = await db.reports.find_one({"id": report_id}, {"_id": 0})
    if not r:
        raise HTTPException(404, "Report not found.")
    if user["role"] == "citizen" and r["userId"] != user["id"]:
        raise HTTPException(404, "Report not found.")
    if user["role"] == "worker":
        raise HTTPException(403, "You do not have access to this screen.")
    if user["role"] == "admin" and not await db.tickets.find_one({"id": r["ticketId"], **scope_filter(user)}, {"_id": 1}):
        raise HTTPException(404, "Report not found in your scope.")
    return media_report_out(r)


@api.post("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, user: dict = Depends(current_user)):
    res = await db.notifications.update_one({"id": notification_id, "userId": user["id"], "readAt": None},
                                            {"$set": {"readAt": datetime.now(timezone.utc)}})
    return {"ok": True, "updated": res.modified_count}


@api.post("/ai/detect")
async def ai_detect(file: Optional[UploadFile] = File(None), user: dict = Depends(current_user)):
    data = await file.read() if file else b"no-image"
    return await asyncio.to_thread(ai_models.detect, data, True)


@api.post("/ai/route")
async def ai_route(file: Optional[UploadFile] = File(None), user: dict = Depends(current_user)):
    data = await file.read() if file else b"no-image"
    return await asyncio.to_thread(ai_models.route, data)


@api.get("/ai/model-info")
async def ai_model_info(user: dict = Depends(current_user)):
    return await asyncio.to_thread(ai_models.model_info)


@api.post("/demo/reset")
async def demo_reset(admin: dict = Depends(require_role("admin"))):
    if not config.DEMO_MODE:
        raise HTTPException(403, "Demo mode is off.")
    summary = await seed.reset_clean(db, actor=admin["id"])
    return {"ok": True, "restored": summary}


admin_actions.register(api, db, require_role, scope_filter, ticket_out)
neighbours.register(api, db, require_role, scope_filter, ticket_out, admin_actions.audit)
closure.register(api, db, require_role, scope_filter, ticket_out)
finalize.register(api, db, require_role, scope_filter, ticket_out)
analytics.register(api, db, require_role, scope_filter)
app.include_router(api)


@app.get("/api/media/{name}")
async def get_media(name: str):
    doc = await db.media.find_one({"_id": name})
    if not doc:
        raise HTTPException(404, "Photo not found.")
    return Response(bytes(doc["data"]), media_type=doc.get("contentType", "image/jpeg"), headers={"Cache-Control": "public, max-age=31536000, immutable"})
app.mount("/api/seed-images", StaticFiles(directory=Path(__file__).resolve().parent.parent / "seed_images"), name="seed-images")
app.add_middleware(
    CORSMiddleware, allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"], allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    app.state.init_task = asyncio.create_task(initial_seed())
    app.state.final_task = asyncio.create_task(finalize.sweep_loop(db))


@app.on_event("shutdown")
async def on_shutdown():
    for task in (app.state.init_task, app.state.final_task):
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
    client.close()

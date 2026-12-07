"""Neighbour verification, nearby feed and the Review tab (brief 7.8, 7.9, 7.14, 10)."""
import base64
import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from zoneinfo import ZoneInfo

from fastapi import Depends, HTTPException, Query
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError

import config
import geo
import priority

PHASE_VALUES = {"report": {"confirm", "fake", "cannot_verify"}, "closure": {"fixed", "not_fixed", "cannot_verify"}}
PHASE_KINDS = {"report": ["nearby_issue"], "closure": ["closure_reporter", "closure_neighbour"]}
VOTE_FIELDS = {"report": ("voteSummary", {"confirm": "confirms", "fake": "fakes", "cannot_verify": "cannotVerify"}),
               "closure": ("closureVotes", {"fixed": "fixed", "not_fixed": "notFixed", "cannot_verify": "cannotVerify"})}
CHANNELS = {"feed", "notification"}
FEED_SORTS = {"newest", "priority", "nearest"}
FIXED_DAYS_IN_FEED = 14
HIDDEN_STATUSES = ["CLOSED_INVALID", "MERGED"]
PRIVATE_FIELDS = ("actions", "assignedWorkerId", "aiResult", "textResult", "aiWhy", "reviewDecision", "reviewBaseline",
                  "evidenceRequest", "transferReason", "closedReason", "mergeReason", "keptSeparateFrom")
IST = ZoneInfo("Asia/Kolkata")


def round10(m: float) -> int:
    return int(round(m / 10.0) * 10)


def is_participant(tk: dict, user_id: str) -> bool:
    return tk.get("reporterId") == user_id or any(e.get("userId") == user_id for e in tk.get("evidenceReports") or [])


def home(user: dict):
    pin = user.get("homePin")
    return (pin["coordinates"][1], pin["coordinates"][0]) if pin else None


def ticket_distance(tk: dict, lat: float, lng: float) -> float:
    c = tk["location"]["coordinates"]
    return geo.haversine_m(lat, lng, c[1], c[0])


def short_reason(tk: dict) -> str:
    ai = tk.get("aiResult") or {}
    det, rt = ai.get("detector") or {}, ai.get("router") or {}
    if tk["primaryCategory"] == "ROAD_DAMAGE" and det.get("count"):
        n = det["count"]
        first = f"{n} pothole{'s' if n != 1 else ''} detected"
    elif rt.get("label") in ("garbage", "waterlogging") and priority.ROUTER_CATEGORY.get(rt["label"]) == tk["primaryCategory"]:
        first = f"{rt['label'].capitalize()} seen in the photo"
    else:
        first = "Based on the description"
    poi = tk.get("nearestPoi")
    return f"{first}, {poi['type']} {poi['distanceM']} m away" if poi else first


def fixed_cutoff(now: datetime) -> datetime:
    return now - timedelta(days=FIXED_DAYS_IN_FEED)


def feed_visible(tk: dict, now: datetime) -> bool:
    if tk["status"] in HIDDEN_STATUSES or tk.get("hiddenFromFeed") or tk.get("flaggedForReview"):
        return False
    if tk["status"].startswith("VERIFIED"):
        return (tk.get("fixedAt") or tk["updatedAt"]) >= fixed_cutoff(now)
    return True


def check_review_flag(tk: dict) -> bool:
    vs, base = tk.get("voteSummary") or {}, tk.get("reviewBaseline") or {}
    c = int(vs.get("confirms") or 0) - int(base.get("confirms") or 0)
    f = int(vs.get("fakes") or 0) - int(base.get("fakes") or 0)
    responding = c + f
    return responding >= config.REVIEW_MIN_VOTES and f / responding >= config.REVIEW_FAKE_SHARE


def vote_phase(tk: dict) -> str:
    return "closure" if tk["status"] == "PENDING_VERIFICATION" else "report"


def closure_open(tk: dict, now: datetime) -> bool:
    w = tk.get("verifyWindow") or {}
    return tk["status"] == "PENDING_VERIFICATION" and bool(w.get("end")) and now <= w["end"]


def vote_out(v: dict) -> dict:
    return {k: v.get(k) for k in ("ticketId", "phase", "value", "channel", "distanceM", "createdAt")}



PUSH_KINDS = ["nearby_issue", "closure_neighbour"]


async def broadcast(db, tk: dict, kind: str, payload_for) -> int:
    """Push an in-app notification to every eligible neighbour of a ticket (shared daily cap)."""
    lng, lat = tk["location"]["coordinates"]
    now = datetime.now(timezone.utc)
    day_start = datetime.now(IST).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
    cursor = db.users.find({
        "role": "citizen", "optedInForNearby": True, "id": {"$ne": tk["reporterId"]},
        "homePin": {"$near": {"$geometry": geo.point(lat, lng), "$maxDistance": config.NEIGHBOUR_RADIUS_M}},
    }, {"_id": 0, "id": 1, "homePin": 1})
    sent = 0
    async for u in cursor:
        d = geo.haversine_m(lat, lng, u["homePin"]["coordinates"][1], u["homePin"]["coordinates"][0])
        if d > config.NEIGHBOUR_RADIUS_M:
            continue
        today = await db.notifications.count_documents({"userId": u["id"], "kind": {"$in": PUSH_KINDS}, "createdAt": {"$gte": day_start}})
        if today >= config.NOTIF_PER_USER_PER_DAY:
            continue
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "userId": u["id"], "ticketId": tk["id"], "kind": kind, "channel": "in_app",
            "payload": payload_for(round10(d)), "createdAt": now, "readAt": None, "answeredAt": None, "answer": None})
        sent += 1
    return sent


async def notify_new_ticket(db, tk: dict) -> int:
    return await broadcast(db, tk, "nearby_issue", lambda m: {
        "ticketId": tk["id"], "phase": "report", "thumbnail": tk.get("mediaUrl"), "photoLabel": tk.get("photoLabel"),
        "place": tk["placeName"], "distanceM": m, "category": tk["primaryCategory"],
        "text": f"Civic issue reported about {m} m from your home pin ({tk['placeName']}). "
                f"Confirm issue exists / Not present - fake / Cannot verify."})


class VoteBody(BaseModel):
    phase: str
    value: str
    channel: str


class NoteBody(BaseModel):
    reason: str = Field(default="", max_length=500)


def encode_cursor(key) -> str:
    return base64.urlsafe_b64encode(json.dumps(key).encode()).decode()


def decode_cursor(cursor: Optional[str]):
    if not cursor:
        return None
    try:
        return json.loads(base64.urlsafe_b64decode(cursor.encode()).decode())
    except (ValueError, json.JSONDecodeError):
        raise HTTPException(422, "Invalid cursor.")


def fixed_sort_key(tk: dict) -> list:
    waiting = 0 if tk["status"] == "PENDING_VERIFICATION" else 1
    ts = (tk.get("fixedAt") or tk.get("updatedAt") or tk["createdAt"]).timestamp()
    return [waiting, -ts, tk["id"]]


def sort_key(sort: str, tk: dict, dist: float) -> list:
    ts = tk["createdAt"].timestamp()
    if sort == "nearest":
        return [round(dist, 3), tk["id"]]
    if sort == "priority":
        return [-(tk["priority"].get("total") or 0), -ts, tk["id"]]
    return [-ts, tk["id"]]


def register(api, db, require_role, scope_filter, ticket_out, audit):
    citizen = require_role("citizen")
    admin_only = require_role("admin")

    async def my_votes(user_id: str, ids: list) -> dict:
        return {(v["ticketId"], v["phase"]): v["value"] async for v in db.votes.find(
            {"voterId": user_id, "ticketId": {"$in": ids}}, {"_id": 0, "ticketId": 1, "phase": 1, "value": 1})}

    async def closure_photos(ids: list) -> dict:
        return {c["ticketId"]: {"url": c.get("photoUrl"), "label": c.get("photoLabel")}
                async for c in db.closures.find({"ticketId": {"$in": ids}, "adminDecision": "APPROVED"},
                                                {"_id": 0, "ticketId": 1, "photoUrl": 1, "photoLabel": 1}).sort("timestamp", 1)}

    def card(tk: dict, dist: float, user_id: str, votes: dict, closures: dict) -> dict:
        photos = [{"url": e.get("photoUrl"), "label": e.get("photoLabel")} for e in tk.get("evidenceReports") or []
                  if e.get("photoUrl") or e.get("photoLabel")][:6]
        if not photos:
            photos = [{"url": tk.get("mediaUrl"), "label": tk.get("photoLabel") or "No photo"}]
        fixed = tk["status"].startswith("VERIFIED")
        phase = vote_phase(tk)
        return {
            "id": tk["id"], "photos": photos, "category": tk["primaryCategory"], "status": tk["status"],
            "priority": {k: tk["priority"].get(k) for k in ("level", "total", "safetyForced", "safetyRule", "reason")},
            "placeName": tk["placeName"], "distanceM": round10(dist), "createdAt": tk["createdAt"],
            "aiReason": short_reason(tk), "othersCount": int(tk.get("otherReportsCount") or 0),
            "phase": phase, "mine": phase == "report" and is_participant(tk, user_id),
            "myVote": votes.get((tk["id"], phase)), "fixed": fixed,
            "closurePhoto": closures.get(tk["id"]) if fixed or phase == "closure" else None,
            "myFixVote": votes.get((tk["id"], "closure")) if fixed else None,
            "description": tk.get("text") or None, "ward": tk.get("ward"),
            "fixedAt": (tk.get("fixedAt") or tk["updatedAt"]) if fixed else None,
        }

    @api.get("/feed")
    async def feed(sort: str = Query("newest"), category: Optional[str] = None, cursor: Optional[str] = None,
                   state: str = Query("open"), user: dict = Depends(citizen)):
        if sort not in FEED_SORTS:
            raise HTTPException(422, "sort must be newest, priority or nearest.")
        if state not in ("open", "fixed"):
            raise HTTPException(422, "state must be open or fixed.")
        pin = home(user)
        if not pin:
            return {"needsHomePin": True, "items": [], "nextCursor": None, "radiusM": config.NEIGHBOUR_RADIUS_M}
        now = datetime.now(timezone.utc)
        query = {"status": {"$nin": HIDDEN_STATUSES}, "hiddenFromFeed": {"$ne": True}, "flaggedForReview": {"$ne": True}}
        if state == "open":
            query["status"] = {"$nin": HIDDEN_STATUSES + ["PENDING_VERIFICATION"], "$not": {"$regex": "^VERIFIED"}}
        else:
            query.pop("status")
            query["$or"] = [
                {"status": "PENDING_VERIFICATION"},
                {"status": {"$regex": "^VERIFIED"}, "$or": [{"fixedAt": {"$gte": fixed_cutoff(now)}},
                                                            {"fixedAt": None, "updatedAt": {"$gte": fixed_cutoff(now)}}]}]
        if category:
            query["primaryCategory"] = category
        docs = await db.tickets.aggregate([
            {"$geoNear": {"near": geo.point(*pin), "distanceField": "_dist", "maxDistance": config.NEIGHBOUR_RADIUS_M,
                          "spherical": True, "query": query, "key": "location"}},
            {"$project": {"_id": 0}},
        ]).to_list(None)
        rows = []
        for tk in docs:
            d = ticket_distance(tk, *pin)
            if d <= config.NEIGHBOUR_RADIUS_M:
                rows.append((fixed_sort_key(tk) if state == "fixed" else sort_key(sort, tk, d), tk, d))
        rows.sort(key=lambda r: r[0])
        after = decode_cursor(cursor)
        if after is not None:
            rows = [r for r in rows if r[0] > after]
        page = rows[:config.FEED_PAGE_SIZE]
        ids = [r[1]["id"] for r in page]
        votes, closures = await my_votes(user["id"], ids), await closure_photos(ids)
        return {
            "needsHomePin": False, "radiusM": config.NEIGHBOUR_RADIUS_M,
            "items": [card(tk, d, user["id"], votes, closures) for _, tk, d in page],
            "nextCursor": encode_cursor(page[-1][0]) if len(rows) > config.FEED_PAGE_SIZE else None,
        }

    @api.get("/feed/{ticket_id}")
    async def feed_ticket(ticket_id: str, user: dict = Depends(citizen)):
        pin = home(user)
        tk = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
        if not tk or not pin or not feed_visible(tk, datetime.now(timezone.utc)) or ticket_distance(tk, *pin) > config.NEIGHBOUR_RADIUS_M:
            raise HTTPException(404, "This issue is not in your nearby feed.")
        out = {k: v for k, v in ticket_out(tk).items() if k not in PRIVATE_FIELDS}
        out["distanceM"] = round10(ticket_distance(tk, *pin))
        out["phase"] = vote_phase(tk)
        out["mine"] = out["phase"] == "report" and is_participant(tk, user["id"])
        out["myVote"] = (await my_votes(user["id"], [tk["id"]])).get((tk["id"], out["phase"]))
        return {"ticket": out}

    @api.post("/tickets/{ticket_id}/vote")
    async def vote(ticket_id: str, body: VoteBody, user: dict = Depends(citizen)):
        if body.phase not in PHASE_VALUES:
            raise HTTPException(422, "phase must be report or closure.")
        if body.value not in PHASE_VALUES[body.phase]:
            raise HTTPException(422, f"Vote must be one of: {', '.join(sorted(PHASE_VALUES[body.phase]))}.")
        if body.channel not in CHANNELS:
            raise HTTPException(422, "Unknown channel.")
        key = {"ticketId": ticket_id, "voterId": user["id"], "phase": body.phase}
        existing = await db.votes.find_one(key, {"_id": 0})
        if existing:
            return {"alreadyVoted": True, "vote": vote_out(existing), "message": "You have already voted on this issue."}
        tk = await db.tickets.find_one({"id": ticket_id}, {"_id": 0})
        if not tk or tk["status"] in HIDDEN_STATUSES:
            raise HTTPException(404, "Issue not found.")
        now = datetime.now(timezone.utc)
        is_reporter = tk.get("reporterId") == user["id"]
        if body.phase == "report" and is_participant(tk, user["id"]):
            raise HTTPException(403, "You reported this issue, so you cannot vote on it.")
        if body.phase == "closure" and not closure_open(tk, now):
            raise HTTPException(409, "Closure voting is not open for this issue.")
        pin = home(user)
        dist = ticket_distance(tk, *pin) if pin else None
        if not (body.phase == "closure" and is_reporter):
            if not pin or not user.get("optedInForNearby"):
                raise HTTPException(403, "Turn on nearby help and set a home pin to verify issues.")
            if dist > config.NEIGHBOUR_RADIUS_M:
                raise HTTPException(403, f"Only neighbours within {config.NEIGHBOUR_RADIUS_M} m of the issue can vote.")
        doc = {**key, "value": body.value, "channel": body.channel, "distanceM": round(dist, 1) if dist is not None else None,
               "voterRole": "reporter" if is_reporter else "neighbour", "createdAt": now}
        try:
            await db.votes.insert_one(dict(doc))
        except DuplicateKeyError:
            existing = await db.votes.find_one(key, {"_id": 0})
            return {"alreadyVoted": True, "vote": vote_out(existing), "message": "You have already voted on this issue."}
        summary, fields = VOTE_FIELDS[body.phase]
        tk = await db.tickets.find_one_and_update({"id": ticket_id}, {"$inc": {f"{summary}.{fields[body.value]}": 1}},
                                                  projection={"_id": 0}, return_document=True)
        await db.notifications.update_many(
            {"userId": user["id"], "ticketId": ticket_id, "kind": {"$in": PHASE_KINDS[body.phase]}, "answeredAt": None},
            {"$set": {"answeredAt": now, "answer": body.value, "readAt": now}})
        if body.phase == "closure":
            return {"alreadyVoted": False, "vote": vote_out(doc), "message": "Thank you. Your answer was recorded."}
        flagged = False
        if not tk.get("flaggedForReview") and check_review_flag(tk):
            res = await db.tickets.update_one({"id": ticket_id, "flaggedForReview": {"$ne": True}}, {"$set": {"flaggedForReview": True}})
            flagged = bool(res.modified_count)
            if flagged:
                vs = tk["voteSummary"]
                await db.audit_log.insert_one({
                    "actor": "system", "role": "system", "action": "flagged_for_review", "ticketId": ticket_id,
                    "oldValue": {"flaggedForReview": False}, "newValue": {"flaggedForReview": True, "confirms": vs.get("confirms", 0), "fakes": vs.get("fakes", 0)},
                    "reason": f"{vs.get('fakes', 0)} of {vs.get('confirms', 0) + vs.get('fakes', 0)} neighbour votes said not present", "ts": now})
        await priority.recompute_priority(db, ticket_id)
        return {"alreadyVoted": False, "vote": vote_out(doc), "flaggedForReview": flagged, "message": "Thank you. Your answer was recorded."}

    async def flagged(ticket_id: str, admin: dict) -> dict:
        tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
        if not tk:
            raise HTTPException(404, "Ticket not found in your scope.")
        if not tk.get("flaggedForReview"):
            raise HTTPException(409, "This ticket is not flagged for review.")
        return tk

    @api.post("/tickets/{ticket_id}/review/dismiss")
    async def review_dismiss(ticket_id: str, body: NoteBody, admin: dict = Depends(admin_only)):
        tk = await flagged(ticket_id, admin)
        now = datetime.now(timezone.utc)
        vs = tk.get("voteSummary") or {}
        note = body.reason.strip() or None
        decision = {"decision": "dismissed", "reason": note, "by": admin["id"], "at": now}
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {
            "flaggedForReview": False, "reviewDecision": decision, "updatedAt": now,
            "reviewBaseline": {"confirms": int(vs.get("confirms") or 0), "fakes": int(vs.get("fakes") or 0)}}})
        await audit(db, admin, "review_dismissed", tk["id"], {"flaggedForReview": True}, {"flaggedForReview": False, "priority": tk["priority"]["level"]}, note)
        return ticket_out(await db.tickets.find_one({"id": tk["id"]}, {"_id": 0}))

    @api.post("/tickets/{ticket_id}/review/close-invalid")
    async def review_close(ticket_id: str, body: NoteBody, admin: dict = Depends(admin_only)):
        reason = body.reason.strip()
        if len(reason) < 3:
            raise HTTPException(422, "A reason of at least 3 characters is required.")
        tk = await flagged(ticket_id, admin)
        now = datetime.now(timezone.utc)
        decision = {"decision": "closed_invalid", "reason": reason, "by": admin["id"], "at": now}
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {
            "status": "CLOSED_INVALID", "flaggedForReview": False, "reviewDecision": decision, "closedReason": reason, "updatedAt": now}})
        await audit(db, admin, "review_closed_invalid", tk["id"], {"status": tk["status"], "flaggedForReview": True},
                    {"status": "CLOSED_INVALID", "flaggedForReview": False}, reason)
        return ticket_out(await db.tickets.find_one({"id": tk["id"]}, {"_id": 0}))

"""Field closure (brief 7.11): worker app, geofence, auto-check, admin approval and the in-app broadcast."""
import asyncio
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from fastapi import Depends, File, Form, HTTPException, UploadFile

import ai_models
import config
import geo
import neighbours
import report_service
from admin_actions import ReasonBody, audit, need_reason

ROUTER_CHECK = {"SOLID_WASTE": "garbage", "DRAINAGE": "waterlogging"}
CLOSURE_SOURCES = {"gps", "simulated"}


def auto_check(category: str, data: bytes, blur: float) -> dict:
    out = {"blurScore": blur, "defectPersists": False, "mock": False, "detector": None, "router": None}
    if category == "ROAD_DAMAGE":
        det = ai_models.detect(data)
        best = det["max_confidence"]
        out.update(mock=bool(det["mock"]), detector={"count": det["count"], "max_confidence": best})
        if best >= config.CLOSURE_PERSIST_CONF:
            out.update(result="FAIL", defectPersists=True,
                       reason=f"The detector still finds a pothole (confidence {best:.2f} ≥ {config.CLOSURE_PERSIST_CONF}). Finish the repair and retake.")
            return out
    elif category in ROUTER_CHECK:
        rt = ai_models.route(data)
        label = ROUTER_CHECK[category]
        conf = float((rt.get("probs") or {}).get(label, rt["confidence"] if rt["label"] == label else 0.0))
        out.update(mock=bool(rt["mock"]), router={"label": rt["label"], "confidence": rt["confidence"], label: round(conf, 4)})
        if conf >= config.CLOSURE_ROUTER_CONF:
            out.update(result="FAIL", defectPersists=True,
                       reason=f"The photo still looks like {label} (confidence {conf:.2f} ≥ {config.CLOSURE_ROUTER_CONF}). Clear the site and retake.")
            return out
    else:
        out.update(result="PASS", reason="No automatic check for this category; an admin reviews the closure photo.")
        return out
    if blur < config.BLUR_MIN:
        out.update(result="FAIL", reason=f"The photo is blurry (sharpness {blur} < {config.BLUR_MIN}). Please retake a sharper photo.")
        return out
    what = "no pothole found" if category == "ROAD_DAMAGE" else f"no {ROUTER_CHECK[category]} found"
    out.update(result="PASS", reason=f"{'MOCK AI: ' if out['mock'] else ''}Auto-check passed: {what}, photo is sharp (sharpness {blur}).")
    return out


def closure_out(c: Optional[dict], tk: dict) -> Optional[dict]:
    if not c:
        return None
    out = {k: c.get(k) for k in ("id", "photoUrl", "photoLabel", "accuracyM", "locationSource", "notes", "timestamp",
                                 "autoCheck", "adminDecision", "adminNote", "windowStart", "windowEnd", "workerId", "finalStatus", "finalReason")}
    if c.get("gps"):
        lng, lat = c["gps"]["coordinates"]
        out["lat"], out["lng"] = lat, lng
        tl, tg = tk["location"]["coordinates"][1], tk["location"]["coordinates"][0]
        out["distanceM"] = round(geo.haversine_m(lat, lng, tl, tg), 1)
    return out


def register(api, db, require_role, scope_filter, ticket_out, uploads_dir: Path):
    worker_only = require_role("worker")
    admin_only = require_role("admin")

    async def current_closure(tk: dict) -> Optional[dict]:
        if tk.get("closureId"):
            return await db.closures.find_one({"id": tk["closureId"]}, {"_id": 0})
        return None

    async def notify(user_id, ticket_id, kind, payload):
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "userId": user_id, "ticketId": ticket_id, "kind": kind, "channel": "in_app",
            "payload": payload, "createdAt": datetime.now(timezone.utc), "readAt": None, "answeredAt": None, "answer": None})

    async def task_out(tk: dict) -> dict:
        out = ticket_out(tk)
        out["closure"] = closure_out(await current_closure(tk), tk)
        out["lastClosureCheck"] = tk.get("lastClosureCheck")
        return out

    async def my_task(ticket_id: str, worker: dict) -> dict:
        tk = await db.tickets.find_one({"id": ticket_id, "assignedWorkerId": worker.get("workerId")}, {"_id": 0})
        if not tk:
            raise HTTPException(404, "This task is not assigned to you.")
        return tk

    @api.get("/worker/tasks")
    async def worker_tasks(worker: dict = Depends(worker_only)):
        docs = await db.tickets.find(
            {"assignedWorkerId": worker.get("workerId"), "status": {"$in": ["IN_PROGRESS", "PENDING_CLOSURE_APPROVAL", "REJECTED"]}},
            {"_id": 0}).to_list(100)
        docs.sort(key=lambda t: (t["priority"]["level"] == "P1", t["priority"]["total"] or 0), reverse=True)
        return {"items": [await task_out(t) for t in docs]}

    @api.get("/worker/tasks/{ticket_id}")
    async def worker_task(ticket_id: str, worker: dict = Depends(worker_only)):
        return await task_out(await my_task(ticket_id, worker))

    @api.post("/tickets/{ticket_id}/closure")
    async def submit_closure(
        ticket_id: str,
        photo: UploadFile = File(...),
        lat: float = Form(..., ge=-90, le=90),
        lng: float = Form(..., ge=-180, le=180),
        accuracy: Optional[float] = Form(None, ge=0),
        locationSource: str = Form("gps"),
        notes: str = Form(""),
        captureSource: str = Form("in_app_camera"),
        capturedAt: Optional[str] = Form(None),
        worker: dict = Depends(worker_only),
    ):
        tk = await my_task(ticket_id, worker)
        if tk["status"] not in ("IN_PROGRESS", "REJECTED"):
            raise HTTPException(409, "A closure can only be sent while the task is in progress.")
        if captureSource == "demo_gallery":
            if not config.ALLOW_GALLERY_UPLOAD:
                raise HTTPException(403, "Gallery uploads are turned off. Please use the in-app camera.")
        else:
            captureSource = "in_app_camera"
        if locationSource not in CLOSURE_SOURCES:
            raise HTTPException(422, "A live GPS location is required for closure.")
        if locationSource == "simulated" and not config.DEMO_MODE:
            raise HTTPException(403, "Simulated location is only available in demo mode.")
        if accuracy is None or accuracy > config.GPS_MAX_ACCURACY_M:
            raise HTTPException(422, "GPS signal too weak, move to open sky.")
        dist = geo.haversine_m(lat, lng, tk["location"]["coordinates"][1], tk["location"]["coordinates"][0])
        if dist > config.GEOFENCE_M:
            raise HTTPException(422, "You must be at the issue site to submit closure.")
        data = await photo.read()
        a = report_service.analyze(data)
        orig_url, shown_url = report_service.save_media(uploads_dir, data, a["img"])
        check = await asyncio.to_thread(auto_check, tk["primaryCategory"], data, a["blurScore"])
        check["gpsDistanceM"] = round(dist, 1)
        now = datetime.now(timezone.utc)
        try:
            captured = datetime.fromisoformat(capturedAt.replace("Z", "+00:00")) if capturedAt else now
        except ValueError:
            captured = now
        cid = f"CLS-{uuid.uuid4().hex[:10]}"
        await db.closures.insert_one({
            "id": cid, "ticketId": tk["id"], "workerId": worker["workerId"], "photoUrl": shown_url, "originalUrl": orig_url,
            "gps": geo.point(lat, lng), "accuracyM": accuracy, "locationSource": locationSource, "captureSource": captureSource,
            "notes": notes.strip()[:500], "timestamp": now, "capturedAt": captured, "autoCheck": check, "adminDecision": None,
            "adminNote": None, "windowStart": None, "windowEnd": None, "finalStatus": None, "finalReason": None})
        last = {"result": check["result"], "reason": check["reason"], "at": now, "closureId": cid}
        upd = {"lastClosureCheck": last, "updatedAt": now}
        if check["result"] == "PASS":
            upd.update(status="PENDING_CLOSURE_APPROVAL", closureId=cid)
        await db.tickets.update_one({"id": tk["id"]}, {"$set": upd})
        await audit(db, worker, "closure_submitted", tk["id"], {"status": tk["status"]},
                    {"status": upd.get("status", tk["status"]), "autoCheck": check["result"], "closureId": cid}, check["reason"])
        return {"result": check["result"], "reason": check["reason"], "status": upd.get("status", tk["status"]),
                "autoCheck": check, "closureId": cid}

    async def pending(ticket_id: str, admin: dict) -> tuple:
        tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
        if not tk:
            raise HTTPException(404, "Ticket not found in your scope.")
        if tk["status"] != "PENDING_CLOSURE_APPROVAL":
            raise HTTPException(409, "This ticket has no closure waiting for approval.")
        c = await current_closure(tk)
        if not c:
            raise HTTPException(409, "No closure photo was found for this ticket.")
        return tk, c

    @api.get("/tickets/{ticket_id}/closure")
    async def get_closure(ticket_id: str, admin: dict = Depends(admin_only)):
        tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
        if not tk:
            raise HTTPException(404, "Ticket not found in your scope.")
        return {"closure": closure_out(await current_closure(tk), tk)}

    @api.post("/tickets/{ticket_id}/closure/approve")
    async def approve_closure(ticket_id: str, admin: dict = Depends(admin_only)):
        tk, c = await pending(ticket_id, admin)
        now = datetime.now(timezone.utc)
        end = now + timedelta(days=config.VERIFY_WINDOW_DAYS)
        res = await db.tickets.update_one({"id": tk["id"], "status": "PENDING_CLOSURE_APPROVAL"}, {"$set": {
            "status": "PENDING_VERIFICATION", "verifyWindow": {"start": now, "end": end}, "updatedAt": now}})
        if not res.modified_count:
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        await db.closures.update_one({"id": c["id"]}, {"$set": {"adminDecision": "APPROVED", "adminBy": admin["id"],
                                                                "windowStart": now, "windowEnd": end}})
        if tk.get("assignedWorkerId"):
            await db.workers.update_one({"id": tk["assignedWorkerId"], "activeTasks": {"$gt": 0}}, {"$inc": {"activeTasks": -1}})
        await audit(db, admin, "closure_approved", tk["id"], {"status": "PENDING_CLOSURE_APPROVAL"},
                    {"status": "PENDING_VERIFICATION", "windowEnd": end.isoformat()}, None)
        days = config.VERIFY_WINDOW_DAYS
        base = {"ticketId": tk["id"], "phase": "closure", "beforePhoto": tk.get("mediaUrl"), "beforeLabel": tk.get("photoLabel"),
                "afterPhoto": c.get("photoUrl"), "place": tk["placeName"], "windowEnd": end.isoformat()}
        await notify(tk["reporterId"], tk["id"], "closure_reporter", {
            **base, "reportId": tk["reportIds"][0],
            "text": f"Your issue was marked resolved. Please confirm within {days} days: Yes, fixed / No, still not fixed / "
                    f"Cannot verify. No action = auto-process after {days} days."})
        sent = await neighbours.broadcast(db, tk, "closure_neighbour", lambda m: {
            **base, "distanceM": m,
            "text": f"Community verification: original vs closure photo, about {m} m from your home pin ({tk['placeName']}). "
                    f"Confirm fix / Issue still persists / Cannot verify. Voting closes in {days} days."})
        out = ticket_out(await db.tickets.find_one({"id": tk["id"]}, {"_id": 0}))
        out["neighboursNotified"] = sent
        return out

    @api.post("/tickets/{ticket_id}/closure/reject")
    async def reject_closure(ticket_id: str, body: ReasonBody, admin: dict = Depends(admin_only)):
        note = need_reason(body.reason, 3)
        tk, c = await pending(ticket_id, admin)
        now = datetime.now(timezone.utc)
        res = await db.tickets.update_one({"id": tk["id"], "status": "PENDING_CLOSURE_APPROVAL"}, {"$set": {
            "status": "IN_PROGRESS", "closureId": None, "updatedAt": now,
            "lastClosureCheck": {"result": "REJECTED", "reason": f"Admin rejected the closure: {note}", "at": now, "closureId": c["id"]}}})
        if not res.modified_count:
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        await db.closures.update_one({"id": c["id"]}, {"$set": {"adminDecision": "REJECTED", "adminNote": note, "adminBy": admin["id"]}})
        await audit(db, admin, "closure_rejected", tk["id"], {"status": "PENDING_CLOSURE_APPROVAL"}, {"status": "IN_PROGRESS"}, note)
        user = await db.users.find_one({"workerId": tk.get("assignedWorkerId")}, {"_id": 0, "id": 1})
        if user:
            await notify(user["id"], tk["id"], "closure_rejected", {
                "ticketId": tk["id"], "text": f"Closure for {tk['id']} ({tk['placeName']}) was rejected: {note.rstrip('.')}. Please fix it and upload a new closure photo."})
        return ticket_out(await db.tickets.find_one({"id": tk["id"]}, {"_id": 0}))

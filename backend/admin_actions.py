"""Admin actions on tickets (brief 7.10) and the append-only audit log."""
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

import config
import priority
import report_service
import routing

OPEN_STATUSES = {"NEW", "NEEDS_EVIDENCE", "CONFIRMED", "IN_PROGRESS", "OUTSIDE_JURISDICTION"}
ACTIVE_TASK_STATUSES = ["IN_PROGRESS", "PENDING_CLOSURE_APPROVAL", "REJECTED"]


def allowed_actions(tk: dict) -> list:
    s, has_worker, dept = tk["status"], bool(tk.get("assignedWorkerId")), tk.get("department")
    out = []
    if s in ("NEW", "NEEDS_EVIDENCE"):
        out.append("confirm")
    if s in ("NEW", "NEEDS_EVIDENCE", "CONFIRMED", "OUTSIDE_JURISDICTION"):
        out.append("reject")
    if s in ("NEW", "CONFIRMED"):
        out.append("request-evidence")
    if s in OPEN_STATUSES:
        out.append("transfer")
        if dept != routing.EXTERNAL_AGENCY:
            out.append("refer-external")
    if s in ("NEW", "CONFIRMED") and not has_worker and dept != routing.EXTERNAL_AGENCY:
        out.append("assign")
    if s == "IN_PROGRESS" and has_worker:
        out.append("reassign")
    if s == "PENDING_CLOSURE_APPROVAL":
        out += ["closure-approve", "closure-reject"]
    if s in ("DISPUTED", "REJECTED", "INCONCLUSIVE"):
        out += ["accept-closure", "reopen"]
    if s == "PENDING_VERIFICATION" and config.DEMO_MODE:
        out += ["demo-fast-forward", "demo-finalize"]
    if tk.get("flaggedForReview") and s not in ("CLOSED_INVALID", "MERGED"):
        out += ["review-dismiss", "review-close-invalid"]
    if not tk.get("hiddenFromFeed") and s not in ("CLOSED_INVALID", "MERGED"):
        out.append("hide-from-feed")
    return out


async def audit(db, actor: dict, action: str, ticket_id: str, old, new, reason: Optional[str]) -> None:
    await db.audit_log.insert_one({
        "actor": actor["id"], "role": actor["role"], "action": action, "ticketId": ticket_id,
        "oldValue": old, "newValue": new, "reason": reason, "ts": datetime.now(timezone.utc)})


class ReasonBody(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


class TransferBody(ReasonBody):
    department: str


class AssignBody(BaseModel):
    workerId: str


class ReassignBody(ReasonBody):
    workerId: str


def need_reason(text: str, minimum: int) -> str:
    r = text.strip()
    if len(r) < minimum:
        raise HTTPException(422, f"A reason of at least {minimum} characters is required.")
    return r


def register(api, db, require_role, scope_filter, ticket_out, uploads_dir: Path):
    async def load(ticket_id: str, admin: dict, action: str) -> dict:
        tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
        if not tk:
            raise HTTPException(404, "Ticket not found in your scope.")
        if action not in allowed_actions(tk):
            raise HTTPException(409, f"This action is not available while the ticket is {tk['status'].replace('_', ' ').lower()}.")
        return tk

    async def fresh(ticket_id: str) -> dict:
        return ticket_out(await db.tickets.find_one({"id": ticket_id}, {"_id": 0}))

    async def notify(user_id, ticket_id, kind, payload):
        await db.notifications.insert_one({
            "id": str(uuid.uuid4()), "userId": user_id, "ticketId": ticket_id, "kind": kind, "channel": "in_app",
            "payload": payload, "createdAt": datetime.now(timezone.utc), "readAt": None, "answeredAt": None})

    def reporter_report(tk: dict) -> str:
        return tk["reportIds"][0]

    async def notify_worker(worker_id: str, tk: dict):
        user = await db.users.find_one({"workerId": worker_id}, {"_id": 0, "id": 1})
        if user:
            lvl = tk["priority"]["level"]
            await notify(user["id"], tk["id"], "worker_assigned", {
                "ticketId": tk["id"], "text": f"New task {tk['id']}: {tk['placeName']}. Priority {lvl}. Open My tasks to start."})

    async def worker_for(tk: dict, worker_id: str) -> dict:
        w = await db.workers.find_one({"id": worker_id, "ward": tk["ward"], "department": tk["department"]}, {"_id": 0})
        if not w:
            raise HTTPException(422, "That worker does not cover this ticket's ward and department.")
        return w

    async def release_worker(worker_id: str):
        await db.workers.update_one({"id": worker_id, "activeTasks": {"$gt": 0}}, {"$inc": {"activeTasks": -1}})

    def snapshot(tk: dict) -> dict:
        return {"status": tk["status"], "department": tk["department"], "assignedWorkerId": tk.get("assignedWorkerId")}

    @api.post("/tickets/{ticket_id}/confirm")
    async def confirm(ticket_id: str, admin: dict = Depends(require_role("admin"))):
        tk = await load(ticket_id, admin, "confirm")
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {"status": "CONFIRMED", "updatedAt": datetime.now(timezone.utc)}})
        await audit(db, admin, "ticket_confirmed", tk["id"], snapshot(tk), {**snapshot(tk), "status": "CONFIRMED"}, None)
        return await fresh(tk["id"])

    @api.post("/tickets/{ticket_id}/reject")
    async def reject(ticket_id: str, body: ReasonBody, admin: dict = Depends(require_role("admin"))):
        reason = need_reason(body.reason, 3)
        tk = await load(ticket_id, admin, "reject")
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {
            "status": "CLOSED_INVALID", "closedReason": reason, "updatedAt": datetime.now(timezone.utc)}})
        await audit(db, admin, "ticket_rejected", tk["id"], snapshot(tk), {**snapshot(tk), "status": "CLOSED_INVALID"}, reason)
        await notify(tk["reporterId"], tk["id"], "report_rejected", {
            "reportId": reporter_report(tk), "ticketId": tk["id"],
            "text": f"Your report {reporter_report(tk)} was closed as not valid. Reason: {reason}"})
        return await fresh(tk["id"])

    @api.post("/tickets/{ticket_id}/request-evidence")
    async def request_evidence(ticket_id: str, body: ReasonBody, admin: dict = Depends(require_role("admin"))):
        note = need_reason(body.reason, 3)
        tk = await load(ticket_id, admin, "request-evidence")
        now = datetime.now(timezone.utc)
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {
            "status": "NEEDS_EVIDENCE", "evidenceRequest": {"note": note, "at": now}, "updatedAt": now}})
        await audit(db, admin, "evidence_requested", tk["id"], snapshot(tk), {**snapshot(tk), "status": "NEEDS_EVIDENCE"}, note)
        await notify(tk["reporterId"], tk["id"], "needs_evidence", {
            "reportId": reporter_report(tk), "ticketId": tk["id"],
            "text": f"An officer needs more evidence for {reporter_report(tk)}: {note} Open Track my issue and add one more photo or a short note."})
        return await fresh(tk["id"])

    async def move_department(tk: dict, admin: dict, new_dept: str, reason: str, action: str, count_mismatch: bool) -> dict:
        now = datetime.now(timezone.utc)
        old_dept = tk["department"]
        upd = {"department": new_dept, "updatedAt": now, "transferReason": reason,
               "routingReason": f"Moved from {old_dept} to {new_dept} by an admin: {reason}"}
        if tk.get("assignedWorkerId"):
            await release_worker(tk["assignedWorkerId"])
            upd["assignedWorkerId"] = None
            if tk["status"] == "IN_PROGRESS":
                upd["status"] = "CONFIRMED"
        await db.tickets.update_one({"id": tk["id"]}, {"$set": upd})
        new_snap = {"status": upd.get("status", tk["status"]), "department": new_dept, "assignedWorkerId": upd.get("assignedWorkerId", tk.get("assignedWorkerId"))}
        await audit(db, admin, action, tk["id"], snapshot(tk), new_snap, reason)
        out = await fresh(tk["id"])
        if count_mismatch:
            me = await db.mapping_errors.find_one_and_update(
                {"originalCategory": tk["primaryCategory"], "originalDepartment": old_dept, "correctDepartment": new_dept},
                {"$inc": {"count": 1}, "$set": {"reason": reason, "updatedAt": now}}, upsert=True, return_document=True, projection={"_id": 0})
            flagged = me["count"] >= config.MAPPING_ERROR_FLAG_COUNT
            if flagged:
                await db.mapping_errors.update_one({"originalCategory": tk["primaryCategory"], "originalDepartment": old_dept,
                                                    "correctDepartment": new_dept}, {"$set": {"flagged": True}})
            if me["count"] == config.MAPPING_ERROR_FLAG_COUNT:
                await audit(db, admin, "mapping_error_flagged", tk["id"], None,
                            {"originalCategory": tk["primaryCategory"], "originalDepartment": old_dept, "correctDepartment": new_dept, "count": me["count"]},
                            f"Same routing mismatch seen {me['count']} times")
            out["mappingError"] = {"count": me["count"], "flagged": flagged, "originalDepartment": old_dept, "correctDepartment": new_dept}
        return out

    @api.post("/tickets/{ticket_id}/transfer")
    async def transfer(ticket_id: str, body: TransferBody, admin: dict = Depends(require_role("admin"))):
        reason = need_reason(body.reason, 5)
        if body.department not in routing.DEPARTMENTS:
            raise HTTPException(422, "Please choose a valid department.")
        tk = await load(ticket_id, admin, "transfer")
        if body.department == tk["department"]:
            raise HTTPException(422, "The ticket is already with that department.")
        return await move_department(tk, admin, body.department, reason, "ticket_transferred", True)

    @api.post("/tickets/{ticket_id}/refer-external")
    async def refer_external(ticket_id: str, body: ReasonBody, admin: dict = Depends(require_role("admin"))):
        reason = need_reason(body.reason, 3)
        tk = await load(ticket_id, admin, "refer-external")
        return await move_department(tk, admin, routing.EXTERNAL_AGENCY, reason, "ticket_referred_external", False)

    @api.post("/tickets/{ticket_id}/hide-from-feed")
    async def hide_from_feed(ticket_id: str, body: ReasonBody, admin: dict = Depends(require_role("admin"))):
        reason = need_reason(body.reason, 3)
        tk = await load(ticket_id, admin, "hide-from-feed")
        now = datetime.now(timezone.utc)
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {"hiddenFromFeed": True, "hiddenReason": reason, "updatedAt": now}})
        await audit(db, admin, "hidden_from_feed", tk["id"], {"hiddenFromFeed": False}, {"hiddenFromFeed": True}, reason)
        return await fresh(tk["id"])

    @api.get("/workers")
    async def list_workers(ward: str = Query(...), department: str = Query(...), admin: dict = Depends(require_role("admin"))):
        sc = admin.get("adminScope")
        if sc and sc != "all" and (sc["ward"] != ward or sc["department"] != department):
            raise HTTPException(403, "You can only see workers in your own ward and department.")
        docs = await db.workers.find({"ward": ward, "department": department}, {"_id": 0}).sort("name", 1).to_list(100)
        return {"items": docs}

    @api.post("/tickets/{ticket_id}/assign")
    async def assign(ticket_id: str, body: AssignBody, admin: dict = Depends(require_role("admin"))):
        tk = await load(ticket_id, admin, "assign")
        w = await worker_for(tk, body.workerId)
        res = await db.tickets.update_one(
            {"id": tk["id"], "assignedWorkerId": None, "status": {"$in": ["NEW", "CONFIRMED"]}},
            {"$set": {"assignedWorkerId": w["id"], "status": "IN_PROGRESS", "updatedAt": datetime.now(timezone.utc)}})
        if not res.modified_count:
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        await db.workers.update_one({"id": w["id"]}, {"$inc": {"activeTasks": 1}})
        await audit(db, admin, "worker_assigned", tk["id"], snapshot(tk),
                    {**snapshot(tk), "status": "IN_PROGRESS", "assignedWorkerId": w["id"]}, None)
        await notify_worker(w["id"], tk)
        return await fresh(tk["id"])

    @api.post("/tickets/{ticket_id}/reassign")
    async def reassign(ticket_id: str, body: ReassignBody, admin: dict = Depends(require_role("admin"))):
        reason = need_reason(body.reason, 3)
        tk = await load(ticket_id, admin, "reassign")
        old = tk["assignedWorkerId"]
        if body.workerId == old:
            raise HTTPException(422, "The ticket is already assigned to that worker.")
        w = await worker_for(tk, body.workerId)
        res = await db.tickets.update_one({"id": tk["id"], "assignedWorkerId": old, "status": "IN_PROGRESS"},
                                          {"$set": {"assignedWorkerId": w["id"], "updatedAt": datetime.now(timezone.utc)}})
        if not res.modified_count:
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        await release_worker(old)
        await db.workers.update_one({"id": w["id"]}, {"$inc": {"activeTasks": 1}})
        await audit(db, admin, "worker_reassigned", tk["id"], snapshot(tk), {**snapshot(tk), "assignedWorkerId": w["id"]}, reason)
        await notify_worker(w["id"], tk)
        return await fresh(tk["id"])

    @api.post("/tracking/{report_id}/evidence")
    async def add_evidence(report_id: str, text: str = Form(""), photo: Optional[UploadFile] = File(None),
                           user: dict = Depends(require_role("citizen"))):
        r = await db.reports.find_one({"id": report_id.strip().upper(), "userId": user["id"]}, {"_id": 0})
        tk = await db.tickets.find_one({"id": r["ticketId"]}, {"_id": 0}) if r else None
        if not tk:
            raise HTTPException(404, "We could not find a report with that tracking ID on your account.")
        if tk["status"] != "NEEDS_EVIDENCE":
            raise HTTPException(409, "No more evidence is needed for this report right now.")
        text = text.strip()[:500]
        data = await photo.read() if photo else b""
        if not data and not text:
            raise HTTPException(422, "Please add a photo or a short note.")
        shown = None
        if data:
            img = report_service.decode_image(data)
            _, shown = report_service.save_media(uploads_dir, data, img)
        now = datetime.now(timezone.utc)
        n = sum(1 for e in tk.get("evidenceReports", []) if e.get("extra")) + 1
        entry = {"reportId": f"{r['id']}-E{n}", "userId": user["id"], "photoUrl": shown, "text": text, "timestamp": now, "extra": True}
        await db.tickets.update_one({"id": tk["id"]}, {"$push": {"evidenceReports": entry}, "$set": {"status": "NEW", "updatedAt": now}})
        await audit(db, user, "evidence_added", tk["id"], {"status": "NEEDS_EVIDENCE"}, {"status": "NEW", "hasPhoto": bool(shown), "hasText": bool(text)}, text or None)
        await priority.recompute_priority(db, tk["id"])
        return {"ok": True, "status": "NEW"}

    @api.get("/audit")
    async def get_audit(ticketId: Optional[str] = None, admin: dict = Depends(require_role("admin"))):
        sc = scope_filter(admin)
        if ticketId:
            if not await db.tickets.find_one({"id": ticketId, **sc}, {"_id": 1}):
                raise HTTPException(404, "Ticket not found in your scope.")
            query = {"ticketId": ticketId}
        elif sc:
            raise HTTPException(422, "Please give a ticketId.")
        else:
            query = {}
        docs = await db.audit_log.find(query, {"_id": 0}).sort("ts", -1).limit(100).to_list(100)
        names = {u["id"]: u["name"] async for u in db.users.find({"id": {"$in": list({d["actor"] for d in docs})}}, {"_id": 0, "id": 1, "name": 1})}
        return {"items": [{**d, "actorName": names.get(d["actor"], d["actor"])} for d in docs]}

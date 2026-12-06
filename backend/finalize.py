"""Final status after the closure window (brief 7.12): vote tally, decision table, escalations, demo controls."""
import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, HTTPException
from pydantic import BaseModel, Field

import config
from admin_actions import ReasonBody, audit, need_reason

log = logging.getLogger("solvenet.finalize")
SYSTEM = {"id": "system", "role": "system"}
ESCALATED = ("DISPUTED", "REJECTED", "INCONCLUSIVE")
SWEEP_SECONDS = 60
MIN_NEIGHBOUR_FIXED_NO_REPORTER = config.NEIGHBOUR_MIN_VOTES_NO_REPORTER


class NoteBody(BaseModel):
    reason: str = Field(default="", max_length=500)


def neighbour_result(fixed: int, not_fixed: int) -> str:
    if fixed > not_fixed:
        return "fixed-majority"
    if not_fixed > fixed:
        return "not-fixed-majority"
    return "split" if fixed else "none"


def decide(reporter: Optional[str], fixed: int, not_fixed: int) -> tuple:
    """Return (final status, plain-English reason). `reporter` is fixed, not_fixed or None (no response)."""
    n = neighbour_result(fixed, not_fixed)
    tally = f"neighbours: {fixed} fixed, {not_fixed} not fixed"
    if reporter == "fixed":
        if n == "fixed-majority":
            return "VERIFIED_CLOSED", f"Reporter said fixed and the neighbours agreed ({tally})."
        if n == "none":
            return "VERIFIED_BY_REPORTER", "Reporter said fixed and no neighbour gave a fixed / not fixed answer."
        return "DISPUTED", f"Reporter said fixed but the neighbours {'said not fixed' if n == 'not-fixed-majority' else 'are split'} ({tally})."
    if reporter == "not_fixed":
        if n in ("not-fixed-majority", "none"):
            why = "the neighbours agreed" if n == "not-fixed-majority" else "no neighbour gave a fixed / not fixed answer"
            return "REJECTED", f"Reporter said not fixed and {why} ({tally})."
        return "DISPUTED", f"Reporter said not fixed but the neighbours {'said fixed' if n == 'fixed-majority' else 'are split'} ({tally})."
    if n == "fixed-majority" and fixed >= MIN_NEIGHBOUR_FIXED_NO_REPORTER:
        return "VERIFIED_BY_NEIGHBOURS", f"The reporter did not respond; {fixed} neighbours said fixed and {not_fixed} said not fixed."
    if n == "not-fixed-majority":
        return "REJECTED", f"The reporter did not respond; most neighbours said not fixed ({tally})."
    if n == "fixed-majority":
        return "INCONCLUSIVE", f"The reporter did not respond and only {fixed} neighbour said fixed (at least {MIN_NEIGHBOUR_FIXED_NO_REPORTER} needed)."
    return "INCONCLUSIVE", f"The reporter did not respond and the neighbours {'are split' if n == 'split' else 'gave no answer'} ({tally})."


async def tally_votes(db, tk: dict) -> dict:
    out = {"reporterVote": None, "reporterRaw": None, "fixed": 0, "notFixed": 0, "cannotVerify": 0}
    async for v in db.votes.find({"ticketId": tk["id"], "phase": "closure"}, {"_id": 0, "voterId": 1, "value": 1}):
        if v["voterId"] == tk.get("reporterId"):
            out["reporterRaw"] = v["value"]
            out["reporterVote"] = v["value"] if v["value"] in ("fixed", "not_fixed") else None
        elif v["value"] == "fixed":
            out["fixed"] += 1
        elif v["value"] == "not_fixed":
            out["notFixed"] += 1
        else:
            out["cannotVerify"] += 1
    return out


async def notify(db, user_id, ticket_id, kind, payload):
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "userId": user_id, "ticketId": ticket_id, "kind": kind, "channel": "in_app",
        "payload": payload, "createdAt": datetime.now(timezone.utc), "readAt": None, "answeredAt": None, "answer": None})


async def archive_round(db, tk: dict) -> None:
    """Move this closure round's votes aside so a new closure can be voted on again."""
    await db.votes.update_many({"ticketId": tk["id"], "phase": "closure"}, {"$set": {"phase": f"closure#{tk.get('closureId') or uuid.uuid4().hex[:8]}"}})
    await db.tickets.update_one({"id": tk["id"]}, {"$unset": {"closureVotes": ""}})


async def alert_worker(db, tk: dict, kind: str, text: str) -> None:
    wid = tk.get("assignedWorkerId")
    user = await db.users.find_one({"workerId": wid}, {"_id": 0, "id": 1}) if wid else None
    if user:
        await notify(db, user["id"], tk["id"], kind, {"ticketId": tk["id"], "priority": "high", "text": text})
        await db.workers.update_one({"id": wid}, {"$inc": {"activeTasks": 1}})


FINAL_TEXT = {
    "VERIFIED_CLOSED": "Your issue is confirmed fixed by you and your neighbours. Thank you for helping.",
    "VERIFIED_BY_REPORTER": "Your issue is confirmed fixed, based on your answer. Thank you.",
    "VERIFIED_BY_NEIGHBOURS": "Your issue is confirmed fixed by your neighbours.",
    "VERIFIED_BY_ADMIN": "An officer reviewed your issue and confirmed it is fixed.",
    "DISPUTED": "Your issue's fix is disputed, so an officer will review it.",
    "REJECTED": "The fix was not accepted. We have sent the worker back to finish the job.",
    "INCONCLUSIVE": "We could not settle whether the issue is fixed, so an officer will review it.",
}


async def tell_reporter(db, tk: dict, status: str, reason: str, text: Optional[str] = None) -> None:
    await notify(db, tk["reporterId"], tk["id"], "final_status", {
        "ticketId": tk["id"], "reportId": tk["reportIds"][0], "status": status, "reason": reason, "place": tk.get("placeName"),
        "text": f"{tk['id']}: {text or FINAL_TEXT[status]} Reason: {reason}"})


async def finalize(db, tk: dict, mode: str, actor: dict = SYSTEM) -> Optional[dict]:
    """Count the closure votes and apply the decision table. Returns the new ticket, or None if already decided."""
    t = await tally_votes(db, tk)
    status, reason = decide(t["reporterVote"], t["fixed"], t["notFixed"])
    if mode == "early":
        reason = f"Finalized early by an admin (demo). {reason}"
    now = datetime.now(timezone.utc)
    decision = {"status": status, "reason": reason, "mode": mode, **t, "at": now}
    upd = {"status": status, "finalDecision": decision, "updatedAt": now}
    if status.startswith("VERIFIED"):
        upd["fixedAt"] = now
    res = await db.tickets.update_one({"id": tk["id"], "status": "PENDING_VERIFICATION"}, {"$set": upd})
    if not res.modified_count:
        return None
    await db.closures.update_one({"id": tk.get("closureId")}, {"$set": {"finalStatus": status, "finalReason": reason}})
    await audit(db, actor, "final_status_decided", tk["id"], {"status": "PENDING_VERIFICATION"},
                {"status": status, "reporterVote": t["reporterVote"], "fixed": t["fixed"], "notFixed": t["notFixed"],
                 "cannotVerify": t["cannotVerify"], "mode": mode}, reason)
    await tell_reporter(db, tk, status, reason)
    if status == "REJECTED":
        await archive_round(db, tk)
        await alert_worker(db, tk, "task_retasked", f"HIGH PRIORITY: the fix for {tk['id']} ({tk['placeName']}) was rejected by the community. "
                                                    f"Please go back, finish the repair and upload a new closure photo.")
    return await db.tickets.find_one({"id": tk["id"]}, {"_id": 0})


async def sweep(db) -> int:
    now = datetime.now(timezone.utc)
    done = 0
    async for tk in db.tickets.find({"status": "PENDING_VERIFICATION", "verifyWindow.end": {"$lte": now}}, {"_id": 0}):
        if await finalize(db, tk, "window_ended"):
            done += 1
    return done


async def sweep_loop(db) -> None:
    while True:
        try:
            await sweep(db)
        except asyncio.CancelledError:
            raise
        except Exception:
            log.exception("closure finalizer sweep failed")
        await asyncio.sleep(SWEEP_SECONDS)


def register(api, db, require_role, scope_filter, ticket_out):
    admin_only = require_role("admin")

    async def scoped(ticket_id: str, admin: dict, statuses: tuple, what: str) -> dict:
        tk = await db.tickets.find_one({"id": ticket_id, **scope_filter(admin)}, {"_id": 0})
        if not tk:
            raise HTTPException(404, "Ticket not found in your scope.")
        if tk["status"] not in statuses:
            raise HTTPException(409, f"{what} is not available while the ticket is {tk['status'].replace('_', ' ').lower()}.")
        return tk

    async def fresh(ticket_id: str) -> dict:
        return ticket_out(await db.tickets.find_one({"id": ticket_id}, {"_id": 0}))

    def need_demo():
        if not config.DEMO_MODE:
            raise HTTPException(403, "Demo mode is off.")

    @api.post("/tickets/{ticket_id}/closure/accept")
    async def accept_closure(ticket_id: str, body: NoteBody, admin: dict = Depends(admin_only)):
        tk = await scoped(ticket_id, admin, ESCALATED, "Accepting the closure")
        note = body.reason.strip()
        now = datetime.now(timezone.utc)
        res = await db.tickets.update_one({"id": tk["id"], "status": tk["status"]}, {"$set": {
            "status": "VERIFIED_BY_ADMIN", "fixedAt": now, "updatedAt": now,
            "adminDecision": {"action": "accepted", "note": note or None, "by": admin["id"], "at": now}}})
        if not res.modified_count:
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        if tk["status"] == "REJECTED" and tk.get("assignedWorkerId"):
            await db.workers.update_one({"id": tk["assignedWorkerId"], "activeTasks": {"$gt": 0}}, {"$inc": {"activeTasks": -1}})
        await audit(db, admin, "closure_accepted", tk["id"], {"status": tk["status"]}, {"status": "VERIFIED_BY_ADMIN"}, note or None)
        await tell_reporter(db, tk, "VERIFIED_BY_ADMIN", note or "Accepted by an admin after review.")
        return await fresh(tk["id"])

    @api.post("/tickets/{ticket_id}/reopen")
    async def reopen(ticket_id: str, body: ReasonBody, admin: dict = Depends(admin_only)):
        reason = need_reason(body.reason, 3)
        tk = await scoped(ticket_id, admin, ESCALATED, "Reopening")
        now = datetime.now(timezone.utc)
        res = await db.tickets.update_one({"id": tk["id"], "status": tk["status"]}, {"$set": {
            "status": "IN_PROGRESS", "closureId": None, "updatedAt": now,
            "adminDecision": {"action": "reopened", "note": reason, "by": admin["id"], "at": now}}})
        if not res.modified_count:
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        await archive_round(db, tk)
        await audit(db, admin, "ticket_reopened", tk["id"], {"status": tk["status"]}, {"status": "IN_PROGRESS"}, reason)
        if tk["status"] == "REJECTED":
            wid = tk.get("assignedWorkerId")
            user = await db.users.find_one({"workerId": wid}, {"_id": 0, "id": 1}) if wid else None
            if user:
                await notify(db, user["id"], tk["id"], "task_reopened", {
                    "ticketId": tk["id"], "priority": "high", "text": f"HIGH PRIORITY: {tk['id']} ({tk['placeName']}) was reopened by an admin: {reason}"})
        else:
            await alert_worker(db, tk, "task_reopened", f"HIGH PRIORITY: {tk['id']} ({tk['placeName']}) was reopened by an admin: {reason}")
        await tell_reporter(db, tk, "IN_PROGRESS", reason, f"An officer reopened {tk['id']} and sent the worker back.")
        return await fresh(tk["id"])

    @api.post("/tickets/{ticket_id}/demo/fast-forward")
    async def fast_forward(ticket_id: str, admin: dict = Depends(admin_only)):
        need_demo()
        tk = await scoped(ticket_id, admin, ("PENDING_VERIFICATION",), "Fast-forward")
        shift = timedelta(days=config.VERIFY_WINDOW_DAYS)
        w = tk.get("verifyWindow") or {}
        start, end = (w.get("start") or datetime.now(timezone.utc)) - shift, (w.get("end") or datetime.now(timezone.utc)) - shift
        await db.tickets.update_one({"id": tk["id"]}, {"$set": {"verifyWindow": {"start": start, "end": end}}})
        await db.closures.update_one({"id": tk.get("closureId")}, {"$set": {"windowStart": start, "windowEnd": end}})
        await audit(db, admin, "demo_fast_forward", tk["id"], {"windowEnd": w.get("end")}, {"windowEnd": end}, f"Demo: moved forward {config.VERIFY_WINDOW_DAYS} days")
        if end <= datetime.now(timezone.utc):
            tk["verifyWindow"] = {"start": start, "end": end}
            await finalize(db, tk, "window_ended", admin)
        return await fresh(tk["id"])

    @api.post("/tickets/{ticket_id}/demo/finalize")
    async def finalize_now(ticket_id: str, admin: dict = Depends(admin_only)):
        need_demo()
        tk = await scoped(ticket_id, admin, ("PENDING_VERIFICATION",), "Finalize now")
        if not await finalize(db, tk, "early", admin):
            raise HTTPException(409, "This ticket was just changed by someone else. Please refresh.")
        return await fresh(tk["id"])

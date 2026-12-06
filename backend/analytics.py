"""Compact admin analytics (brief 7.13): counts by category/department/status, workload, escalations, mapping errors, closure quality."""
from collections import Counter

from fastapi import Depends

VERIFIED_CLOSED = ("VERIFIED_CLOSED", "VERIFIED_BY_NEIGHBOURS", "VERIFIED_BY_ADMIN")
CLOSED_UNVERIFIED = ("VERIFIED_BY_REPORTER", "INCONCLUSIVE")
ESCALATED = ("DISPUTED", "REJECTED", "INCONCLUSIVE")
MIN_RESOLUTION_SAMPLES = 3


def is_open(tk: dict) -> bool:
    return not (tk["status"].startswith("VERIFIED") or tk["status"] in ("CLOSED_INVALID", "MERGED"))


def rows(counter: Counter) -> list:
    return [{"name": k, "count": v} for k, v in sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))]


def resolution_hours(tickets: list) -> list:
    out = []
    for t in tickets:
        end, start = t.get("fixedAt"), t.get("createdAt")
        if t["status"].startswith("VERIFIED") and end and start and end > start:
            out.append((end - start).total_seconds() / 3600)
    return out


def register(api, db, require_role, scope_filter):
    @api.get("/analytics/insights")
    async def insights(admin: dict = Depends(require_role("admin"))):
        sc = scope_filter(admin)
        tickets = await db.tickets.find({**sc, "status": {"$ne": "MERGED"}}, {"_id": 0}).to_list(5000)
        ids = [t["id"] for t in tickets]
        open_t = [t for t in tickets if is_open(t)]
        workers = {w["id"]: w["name"] async for w in db.workers.find({}, {"_id": 0, "id": 1, "name": 1})}
        reopened = await db.audit_log.distinct("ticketId", {"action": "ticket_reopened", "ticketId": {"$in": ids}})
        me_query = {}
        if admin.get("adminScope") not in (None, "all"):
            dept = admin["adminScope"]["department"]
            me_query = {"$or": [{"originalDepartment": dept}, {"correctDepartment": dept}]}
        mapping = [{"originalCategory": m["originalCategory"], "originalDepartment": m["originalDepartment"],
                    "correctDepartment": m["correctDepartment"], "count": m.get("count", 0), "flagged": bool(m.get("flagged"))}
                   async for m in db.mapping_errors.find(me_query, {"_id": 0})]
        hours = resolution_hours(tickets)
        status = Counter(t["status"] for t in tickets)
        return {
            "total": len(tickets), "open": len(open_t),
            "byCategory": rows(Counter(t["primaryCategory"] for t in tickets)),
            "byDepartment": rows(Counter(t["department"] for t in tickets)),
            "byStatus": rows(status),
            "workloadByDepartment": rows(Counter(t["department"] for t in open_t)),
            "workloadByWorker": rows(Counter(workers.get(t["assignedWorkerId"], t["assignedWorkerId"]) for t in open_t if t.get("assignedWorkerId"))),
            "escalated": {"current": sum(status[s] for s in ESCALATED), **{s: status[s] for s in ESCALATED}},
            "reopened": len(reopened),
            "mappingErrors": mapping,
            "closure": {"verified": sum(status[s] for s in VERIFIED_CLOSED), "unverified": sum(status[s] for s in CLOSED_UNVERIFIED)},
            "resolution": {"samples": len(hours), "avgHours": round(sum(hours) / len(hours), 1) if len(hours) >= MIN_RESOLUTION_SAMPLES else None},
        }

"""Priority engine (brief 7.7): P = S (severity) + R (nearby places) + C (community), out of 100."""
import config
import geo

UNRANKED = {"S": None, "R": None, "C": None, "total": None, "level": "UNRANKED", "safetyRule": None,
            "breakdown": [], "reason": "Priority has not been calculated yet."}
ROUTER_CATEGORY = {"garbage": "SOLID_WASTE", "waterlogging": "DRAINAGE"}
POI_LABEL = {"school": "School zone", "hospital": "Hospital zone", "station": "Station nearby",
             "market": "Market nearby", "junction": "Junction nearby"}
URGENCY_RANK = {"CRITICAL": 2, "HIGH": 1}


def _urgency(reports: list) -> str:
    best = "LOW"
    for r in reports:
        u = (r.get("textResult") or {}).get("urgency") or "LOW"
        if URGENCY_RANK.get(u, 0) > URGENCY_RANK.get(best, 0):
            best = u
    return best


def _detector(reports: list):
    count = cov = conf = 0
    for r in reports:
        d = (r.get("aiResult") or {}).get("detector") or {}
        count, cov, conf = max(count, d.get("count") or 0), max(cov, d.get("coverage") or 0), max(conf, d.get("max_confidence") or 0)
    return count, cov, conf


def _router_conf(reports: list, category: str):
    best = None
    for r in reports:
        rt = (r.get("aiResult") or {}).get("router") or {}
        if ROUTER_CATEGORY.get(rt.get("label")) == category and (best is None or rt["confidence"] > best):
            best = rt["confidence"]
    return best


def severity(category: str, reports: list) -> tuple:
    urg = _urgency(reports)
    up = config.PRI_URGENCY_PTS.get(urg, 0)
    urg_txt = f"{urg.lower()} urgency wording in the description (+{up})" if up else "no urgent wording in the description (+0)"
    count, cov, conf = _detector(reports)
    if category == "ROAD_DAMAGE" and count >= 1:
        cp = (config.PRI_COUNT_PTS_MANY if count >= config.PRI_COUNT_MANY_MIN
              else config.PRI_COUNT_PTS_FEW if count >= config.PRI_COUNT_FEW_MIN else config.PRI_COUNT_PTS_ONE)
        cv = config.PRI_COVERAGE_PTS_HIGH if cov >= config.PRI_COVERAGE_HIGH else (
            config.PRI_COVERAGE_PTS_MID if cov >= config.PRI_COVERAGE_MID else 0)
        raw = cp + cv + up
        s = min(config.PRI_S_MAX, raw) * (config.PRI_CONF_BASE + config.PRI_CONF_WEIGHT * conf)
        return s, urg, (f"{count} pothole{'s' if count != 1 else ''} found (+{cp}), {round(cov * 100)}% of the photo damaged (+{cv}), "
                        f"{urg_txt} = {raw}, scaled by detector confidence {conf:.2f}")
    rc = _router_conf(reports, category)
    if category in ROUTER_CATEGORY.values() and rc is not None:
        s = min(config.PRI_S_MAX, config.PRI_ROUTER_BASE + config.PRI_ROUTER_WEIGHT * rc + up)
        name = "Garbage" if category == "SOLID_WASTE" else "Waterlogging"
        return s, urg, f"{name} seen in the photo (base {config.PRI_ROUTER_BASE} + {config.PRI_ROUTER_WEIGHT * rc:.1f} for AI confidence {rc:.2f}), {urg_txt}"
    return config.PRI_TEXT_ONLY_BASE + up, urg, f"No photo evidence for this type (base {config.PRI_TEXT_ONLY_BASE}), {urg_txt}"


async def nearby_score(db, lat: float, lng: float) -> tuple:
    best = None
    cursor = db.pois.find({"location": {"$near": {"$geometry": geo.point(lat, lng), "$maxDistance": config.PRI_R_FAR_M}}}, {"_id": 0})
    async for p in cursor:
        c = p["location"]["coordinates"]
        d = geo.haversine_m(lat, lng, c[1], c[0])
        if p["type"] in ("school", "hospital"):
            pts = config.PRI_R_SENSITIVE_NEAR if d <= config.PRI_R_NEAR_M else config.PRI_R_SENSITIVE_FAR
        else:
            pts = config.PRI_R_OTHER
        if best is None or (pts, -d) > (best[0], -best[1]):
            best = (pts, d, p)
    if best is None:
        return 0, None, f"No school, hospital, station, market or junction within {config.PRI_R_FAR_M} m, 0/{config.PRI_R_MAX}"
    pts, d, p = best
    return pts, p["type"], f"{POI_LABEL[p['type']]}: {round(d)} m from {p['name']}, {pts}/{config.PRI_R_MAX}"


def community(extra: int, votes: dict) -> tuple:
    confirms, fakes = int(votes.get("confirms") or 0), int(votes.get("fakes") or 0)
    raw = config.PRI_C_PER_EXTRA_REPORT * extra + config.PRI_C_PER_NET_VOTE * (confirms - fakes)
    c = max(0, min(config.PRI_C_MAX, raw))
    return c, (f"{extra} extra report{'s' if extra != 1 else ''}, {confirms} confirm{'s' if confirms != 1 else ''} and "
               f"{fakes} fake vote{'s' if fakes != 1 else ''}: {c}/{config.PRI_C_MAX}")


def safety_rule(s: float, r: int, urg: str, poi_type, texts: list):
    place = f"a {poi_type}" if poi_type else "a sensitive place"
    if s >= config.SAFETY_S_MIN and r >= config.SAFETY_R_MIN:
        return "a", f"Severe hazard within {config.PRI_R_FAR_M} m of {place}"
    if urg == "CRITICAL" and r >= config.SAFETY_R_MIN:
        return "b", f"Critical hazard within {config.PRI_R_FAR_M} m of {place}"
    blob = " ".join(texts).lower()
    for w in config.EMERGENCY_WORDS:
        if w in blob:
            return "c", f"Emergency hazard reported: {w}"
    return None, None


def level_for(total: int) -> str:
    if total >= config.PRI_P1_MIN:
        return "P1"
    if total >= config.PRI_P2_MIN:
        return "P2"
    return "P3" if total >= config.PRI_P3_MIN else "P4"


async def recompute_priority(db, ticket) -> dict:
    """Recalculate and store ticket['priority']. Accepts a ticket dict or id; call again whenever votes change (Phase 9)."""
    tk = ticket if isinstance(ticket, dict) else await db.tickets.find_one({"id": ticket}, {"_id": 0})
    reports = await db.reports.find({"ticketId": tk["id"]}, {"_id": 0}).to_list(200)
    lng, lat = tk["location"]["coordinates"]
    s, urg, s_why = severity(tk["primaryCategory"], reports)
    s = round(min(config.PRI_S_MAX, s), 1)
    r, poi_type, r_why = await nearby_score(db, lat, lng)
    c, c_why = community(int(tk.get("otherReportsCount") or 0), tk.get("voteSummary") or {})
    total = round(s + r + c)
    texts = [x.get("text") or "" for x in reports] + [tk.get("text") or ""] + [e.get("text") or "" for e in tk.get("evidenceReports", [])]
    rule, rule_why = safety_rule(s, r, urg, poi_type, texts)
    level = "P1" if rule else level_for(total)
    pr = {
        "S": s, "R": r, "C": c, "total": total, "level": level, "safetyRule": rule, "safetyForced": bool(rule) and level_for(total) != "P1",
        "breakdown": [
            {"part": "S", "label": "Severity", "points": s, "max": config.PRI_S_MAX, "reason": s_why},
            {"part": "R", "label": "Nearby places", "points": r, "max": config.PRI_R_MAX, "reason": r_why},
            {"part": "C", "label": "Community", "points": c, "max": config.PRI_C_MAX, "reason": c_why},
        ],
        "reason": rule_why or f"Score {total}/100: severity {s}, nearby places {r}, community {c}",
    }
    await db.tickets.update_one({"id": tk["id"]}, {"$set": {"priority": pr}})
    return pr

"""Duplicate rule (brief 7.5). Matches on category + distance only; perceptual hash is never used here."""
import config
import geo

EARTH_R_M = 6378100.0
CLOSED_STATUSES = ["CLOSED_INVALID", "MERGED"]


async def find_duplicate(db, lat: float, lng: float, category: str):
    """Return (ticket, distance_m, kind) for the nearest open same-category ticket; kind is 'child', 'possible' or None."""
    radius = config.POSSIBLE_DUP_RADIUS_M + 1
    query = {
        "primaryCategory": category,
        "mergedInto": {"$exists": False},
        "status": {"$nin": CLOSED_STATUSES, "$not": {"$regex": "^VERIFIED"}},
        "location": {"$geoWithin": {"$centerSphere": [[lng, lat], radius / EARTH_R_M]}},
    }
    best, best_d = None, None
    async for t in db.tickets.find(query, {"_id": 0}):
        c = t["location"]["coordinates"]
        d = geo.haversine_m(lat, lng, c[1], c[0])
        if best_d is None or d < best_d:
            best, best_d = t, d
    if best is None or best_d > config.POSSIBLE_DUP_RADIUS_M:
        return None, None, None
    return best, best_d, ("child" if best_d <= config.DUPLICATE_RADIUS_M else "possible")


def reason_for(kind, ticket, dist) -> str:
    if kind == "child":
        return f"Same category, {round(dist)} m from {ticket['id']}, ticket open"
    if kind == "possible":
        return (f"Same category, {round(dist)} m from {ticket['id']} (more than {config.DUPLICATE_RADIUS_M} m, up to "
                f"{config.POSSIBLE_DUP_RADIUS_M} m): possible duplicate, admin can merge or keep separate")
    return f"No open same-category ticket within {config.POSSIBLE_DUP_RADIUS_M} m"

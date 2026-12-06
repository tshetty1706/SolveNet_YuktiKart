"""GIS ward lookup, nearest place and department routing (brief 7.6)."""
import geo
import seed

from routing_text import POI_TYPES, place_name, routing_reason, ward_reason  # noqa: F401

POI_RADIUS_M = 100
EXTERNAL_AGENCY = "External agency"
DEPARTMENTS = list(seed.DEPT.values()) + [EXTERNAL_AGENCY]
OUTSIDE_STATUS = "OUTSIDE_JURISDICTION"


async def locate(db, lat: float, lng: float, category: str) -> dict:
    pt = geo.point(lat, lng)
    w = await db.wards.find_one({"geometry": {"$geoIntersects": {"$geometry": pt}}}, {"_id": 0, "name": 1})
    ward = w["name"] if w else None
    p = await db.pois.find_one(
        {"type": {"$in": POI_TYPES}, "location": {"$near": {"$geometry": pt, "$maxDistance": POI_RADIUS_M}}}, {"_id": 0})
    poi = None
    if p:
        c = p["location"]["coordinates"]
        poi = {"name": p["name"], "type": p["type"], "distanceM": round(geo.haversine_m(lat, lng, c[1], c[0]))}
    dept = seed.DEPT.get(category, seed.DEPT["OTHER"])
    return {
        "ward": ward, "wardReason": ward_reason(ward), "nearestPoi": poi, "placeName": place_name(poi, ward),
        "department": dept, "routingReason": routing_reason(category, dept, ward),
        "outside": ward is None, "status": OUTSIDE_STATUS if ward is None else "NEW",
    }

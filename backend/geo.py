import math

EARTH_R = 6371000.0
CENTRE = (19.2402, 73.1500)  # lat, lng anchor for Kalyan East seed cluster


def haversine_m(lat1, lng1, lat2, lng2) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_R * math.asin(math.sqrt(a))


def offset(lat, lng, dx_m, dy_m):
    """Move dx metres east, dy metres north."""
    dlat = dy_m / 111320.0
    dlng = dx_m / (111320.0 * math.cos(math.radians(lat)))
    return round(lat + dlat, 6), round(lng + dlng, 6)


def point(lat, lng) -> dict:
    return {"type": "Point", "coordinates": [lng, lat]}


def rect_polygon(lng_min, lat_min, lng_max, lat_max) -> dict:
    ring = [[lng_min, lat_min], [lng_max, lat_min], [lng_max, lat_max], [lng_min, lat_max], [lng_min, lat_min]]
    return {"type": "Polygon", "coordinates": [ring]}

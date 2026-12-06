"""Plain-language routing texts shared by the live routing code and the demo seed (brief 7.6)."""

POI_TYPES = ["school", "hospital", "station", "market"]
CAT_NAMES = {"ROAD_DAMAGE": "Road damage", "SOLID_WASTE": "Solid waste", "DRAINAGE": "Drainage / waterlogging",
             "WATER_LEAKAGE": "Water leakage", "OTHER": "Other issues"}


def ward_reason(ward):
    if ward:
        return f"The location is inside the {ward} ward boundary (simplified demo geometry)."
    return ("The location is outside every ward boundary, so the status is 'outside jurisdiction / manual selection'. "
            "Only the commissioner view (admin_all) can see it.")


def routing_reason(category, dept, ward):
    name = CAT_NAMES.get(category, category)
    if ward:
        return (f"{name} goes to {dept}. The location is in {ward}, so it appears in the {dept} · {ward} queue "
                f"(the commissioner view sees every queue).")
    return f"{name} goes to {dept}, but no ward matched, so only the commissioner view can see it until a ward is picked manually."


def place_name(poi, ward):
    if poi:
        return f"Near {poi['name']}, {ward}" if ward else f"Near {poi['name']}"
    return ward or "Outside covered wards"

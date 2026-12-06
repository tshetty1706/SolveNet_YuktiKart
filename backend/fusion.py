"""Text + image fusion (brief 7.3). Pure function: returns a category decision plus a plain-English reason. Never rejects a report."""

ROUTER_OK = 0.6
CONFLICT_MIN_POTHOLES = 2
CONFLICT_MIN_CONF = 0.85

NAMES = {"ROAD_DAMAGE": "road damage", "SOLID_WASTE": "solid waste", "DRAINAGE": "drainage / waterlogging",
         "WATER_LEAKAGE": "water leakage", "OTHER": "other"}


def _n(cat):
    return NAMES.get(cat, cat)


def fuse(text_result: dict, has_text: bool, det: dict, route: dict, citizen_cat: str) -> dict:
    tcats = text_result.get("categories", [])
    icat, iconf, ilabel = route["category"], route["confidence"], route["label"]
    image_strong = iconf >= ROUTER_OK and icat != "OTHER"
    potholes = det.get("count", 0) >= CONFLICT_MIN_POTHOLES and det.get("max_confidence", 0) >= CONFLICT_MIN_CONF
    out = {"category": citizen_cat, "consistency": "uncertain", "reviewRequired": False, "code": None, "reason": "",
           "alsoCategories": []}

    if tcats and "ROAD_DAMAGE" not in tcats and potholes:
        out.update(
            consistency="mismatch", reviewRequired=True, code="TEXT_IMAGE_CATEGORY_CONFLICT", alsoCategories=["ROAD_DAMAGE"],
            reason=(f"TEXT_IMAGE_CATEGORY_CONFLICT: the text points to {_n(tcats[0])}, but the photo shows "
                    f"{det['count']} potholes (detector confidence {det['max_confidence']}). Sent to review; kept the citizen's category ({_n(citizen_cat)})."))
        return out

    if tcats:
        if image_strong and icat in tcats:
            out.update(category=icat, consistency="consistent", code="FULL_AGREEMENT",
                       reason=f"Full Agreement: the text mentions {_n(icat)} and the photo agrees (router confidence {iconf}).")
        elif image_strong:
            out.update(consistency="mismatch", code="TEXT_IMAGE_DISAGREE",
                       reason=(f"The text points to {_n(tcats[0])} but the photo looks like {_n(icat)} (confidence {iconf}). "
                               f"Used the citizen's category: {_n(citizen_cat)}."))
        else:
            out.update(consistency="uncertain", code="IMAGE_WEAK",
                       reason=(f"The text points to {_n(tcats[0])}; the photo is unclear for this ({ilabel}, confidence {iconf}). "
                               f"Used the citizen's category: {_n(citizen_cat)}."))
        if out["category"] in ("WATER_LEAKAGE", "OTHER"):
            out["reason"] += " Text-based, needs admin confirmation."
        return out

    if not has_text and ilabel == "other" and iconf < ROUTER_OK:
        out.update(reviewRequired=True, code="IMAGE_UNCLEAR_NO_TEXT",
                   reason=(f"REVIEW_REQUIRED: no description and the photo is unclear (router says 'other', confidence {iconf}). "
                           f"Kept the citizen's category: {_n(citizen_cat)}."))
        return out

    why_text = "No description was given" if not has_text else "The description has no specific category"
    if icat != "OTHER":
        cons = ("consistent" if icat == citizen_cat else "mismatch") if iconf >= ROUTER_OK else "uncertain"
        note = "" if icat == citizen_cat else f" (the citizen chose {_n(citizen_cat)})"
        out.update(category=icat, consistency=cons, code="IMAGE_RESULT",
                   reason=f"{why_text}, so the photo result was used: {_n(icat)} (router confidence {iconf}){note}.")
    else:
        out.update(code="IMAGE_OTHER",
                   reason=f"{why_text} and the photo does not clearly show a known issue; used the citizen's category: {_n(citizen_cat)}.")
    return out

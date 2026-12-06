import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fusion import fuse  # noqa: E402
from text_engine import analyze_text  # noqa: E402


def det(n=0, c=0.0):
    return {"count": n, "max_confidence": c}


def route(label, conf):
    cat = {"pothole": "ROAD_DAMAGE", "garbage": "SOLID_WASTE", "waterlogging": "DRAINAGE", "other": "OTHER"}[label]
    return {"label": label, "confidence": conf, "category": cat}


def run(text, d, r, citizen):
    return fuse(analyze_text(text), bool(text.strip()), d, r, citizen)


def test_full_agreement():
    f = run("big pothole on road", det(1, 0.9), route("pothole", 0.8), "ROAD_DAMAGE")
    assert f["consistency"] == "consistent" and f["code"] == "FULL_AGREEMENT" and not f["reviewRequired"]
    assert f["reason"].startswith("Full Agreement")


def test_text_specific_image_disagrees_uses_citizen_category():
    f = run("kachra pada hai", det(0, 0), route("pothole", 0.9), "SOLID_WASTE")
    assert f["category"] == "SOLID_WASTE" and f["consistency"] == "mismatch"


def test_text_specific_image_weak_uses_citizen_category():
    f = run("garbage dump", det(0, 0), route("other", 0.4), "SOLID_WASTE")
    assert f["category"] == "SOLID_WASTE" and f["consistency"] == "uncertain"


def test_no_text_uses_image_result():
    f = run("", det(0, 0), route("waterlogging", 0.9), "OTHER")
    assert f["category"] == "DRAINAGE" and f["code"] == "IMAGE_RESULT" and not f["reviewRequired"]


def test_vague_text_uses_image_result():
    f = run("please fix soon", det(0, 0), route("garbage", 0.85), "SOLID_WASTE")
    assert f["category"] == "SOLID_WASTE" and f["consistency"] == "consistent"


def test_other_low_conf_no_text_requires_review():
    f = run("", det(0, 0), route("other", 0.5), "OTHER")
    assert f["reviewRequired"] and f["code"] == "IMAGE_UNCLEAR_NO_TEXT"


def test_other_low_conf_with_text_not_review():
    f = run("street light off", det(0, 0), route("other", 0.5), "OTHER")
    assert not f["reviewRequired"]


def test_text_image_conflict_review():
    f = run("naala overflow near lane", det(3, 0.88), route("waterlogging", 0.5), "DRAINAGE")
    assert f["reviewRequired"] and f["code"] == "TEXT_IMAGE_CATEGORY_CONFLICT" and f["consistency"] == "mismatch"
    assert "ROAD_DAMAGE" in f["alsoCategories"] and f["category"] == "DRAINAGE"


def test_no_conflict_below_thresholds():
    assert not run("naala overflow", det(1, 0.95), route("waterlogging", 0.9), "DRAINAGE")["reviewRequired"]
    assert not run("naala overflow", det(3, 0.8), route("waterlogging", 0.9), "DRAINAGE")["reviewRequired"]

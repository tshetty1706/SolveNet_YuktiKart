import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from text_engine import analyze_text  # noqa: E402


def test_english_pothole_medium():
    r = analyze_text("There is a big pothole on the road")
    assert r["categories"] == ["ROAD_DAMAGE"]
    assert r["urgency"] == "MEDIUM"
    assert r["flags"] == []


def test_hinglish_khadda_and_kachra_multilabel():
    r = analyze_text("Sadak pe bada khadda hai aur paas me kachra bhi pada hai")
    assert set(r["categories"]) == {"ROAD_DAMAGE", "SOLID_WASTE"}
    assert r["urgency"] == "MEDIUM"


def test_hindi_devanagari_garbage():
    r = analyze_text("गली में कचरा पड़ा है")
    assert r["categories"] == ["SOLID_WASTE"]
    assert r["urgency"] == "MEDIUM"


def test_marathi_pothole_near_school():
    r = analyze_text("शाळेजवळ रस्त्यावर खड्डा आहे, शाळा समोर")
    assert "ROAD_DAMAGE" in r["categories"]
    assert "school" in r["flags"]


def test_pipe_burst_is_critical_water_leakage():
    r = analyze_text("Pipe burst near the hospital, water gushing everywhere")
    assert r["categories"] == ["WATER_LEAKAGE"]
    assert r["urgency"] == "CRITICAL"
    assert "hospital" in r["flags"]


def test_hinglish_paani_leak():
    r = analyze_text("Paani leak ho raha hai pipe se")
    assert r["categories"] == ["WATER_LEAKAGE"]
    assert r["urgency"] == "MEDIUM"


def test_hinglish_paani_bhar_is_drainage_not_water_leakage():
    r = analyze_text("Baarish ke baad paani bhar gaya hai, naala overflow")
    assert r["categories"] == ["DRAINAGE"]
    assert "monsoon" in r["flags"]


def test_open_manhole_critical_drainage():
    r = analyze_text("Open manhole on the highway, very dangerous")
    assert r["categories"] == ["DRAINAGE"]
    assert r["urgency"] == "CRITICAL"
    assert "highway" in r["flags"]


def test_high_urgency_keywords():
    r = analyze_text("Severe garbage dump, please fix urgent")
    assert r["categories"] == ["SOLID_WASTE"]
    assert r["urgency"] == "HIGH"


def test_critical_beats_high():
    r = analyze_text("urgent: accident because of pothole")
    assert r["urgency"] == "CRITICAL"
    assert r["categories"] == ["ROAD_DAMAGE"]


def test_unrelated_text_is_low_and_empty():
    r = analyze_text("Street light is not working since yesterday")
    assert r["categories"] == []
    assert r["urgency"] == "LOW"
    assert r["flags"] == []


def test_empty_and_whole_word_matching():
    assert analyze_text("")["urgency"] == "LOW"
    assert analyze_text(None)["categories"] == []
    # "broadcast" must not match "road"; "wastewater" must not match "waste"
    assert analyze_text("broadcast wastewater")["categories"] == []


def test_matched_keywords_reported():
    r = analyze_text("Gutter overflow, sewage smell, urgent")
    assert r["categories"] == ["DRAINAGE"]
    assert {"gutter", "overflow", "sewage"} <= set(r["matched"]["categories"]["DRAINAGE"])
    assert r["matched"]["urgency"] == ["urgent"]

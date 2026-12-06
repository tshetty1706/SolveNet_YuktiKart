"""Rule-based text engine (brief 7.1). English / Hindi / Marathi / Hinglish keywords, no LLM, no network."""
import re
import unicodedata

CATEGORY_TERMS = {
    "ROAD_DAMAGE": [
        "pothole", "potholes", "khadda", "khadde", "gaddha", "gadda", "gadde", "khadda", "road", "roads", "crater",
        "sadak", "rasta", "raasta", "गड्ढा", "गड्ढे", "गढ्ढा", "खड्डा", "खड्डे", "सड़क", "रस्ता", "रोड",
    ],
    "SOLID_WASTE": [
        "kachra", "kachara", "kooda", "kuda", "garbage", "waste", "dump", "dumping", "trash", "rubbish",
        "कचरा", "कूड़ा", "कचऱ्या",
    ],
    "WATER_LEAKAGE": [
        "paani", "pani", "water leak", "water leakage", "pipe burst", "burst pipe", "leakage", "leaking", "leak",
        "pipe phat", "pipe fat", "pipeline phat", "पानी", "पाणी", "गळती", "रिसाव", "पाइप फट", "पाईप फुटला",
    ],
    "DRAINAGE": [
        "drain", "drains", "drainage", "gutter", "gutters", "naala", "nala", "naali", "nali", "sewage", "sewer",
        "manhole", "overflow", "overflowing", "waterlogging", "water logging", "waterlogged", "flooding", "flooded",
        "paani bhar", "pani bhar", "paani jama", "pani jama", "नाला", "नाली", "गटर", "मैनहोल", "जलभराव",
        "पानी भर", "पाणी साचले", "पाणी साचणे", "सांडपाणी",
    ],
}

URGENCY_TERMS = {
    "CRITICAL": [
        "accident", "accidents", "injury", "injured", "dangerous", "live wire", "open manhole", "pipe burst",
        "burst pipe", "gushing", "khatarnak", "jaan ka khatra", "pipe phat", "दुर्घटना", "अपघात", "खतरनाक",
        "धोकादायक", "जानलेवा", "खुला मैनहोल", "खुले मैनहोल", "घायल", "जखमी",
    ],
    "HIGH": [
        "severe", "urgent", "urgently", "emergency", "jaldi", "turant", "tatkal", "gambhir", "गंभीर", "तुरंत",
        "जल्दी", "तात्काळ", "लवकर",
    ],
}

FLAG_TERMS = {
    "school": ["school", "schools", "shala", "vidyalaya", "स्कूल", "शाळा", "विद्यालय", "पाठशाला"],
    "hospital": ["hospital", "hospitals", "aspatal", "dawakhana", "rugnalaya", "अस्पताल", "हॉस्पिटल", "रुग्णालय", "दवाखाना"],
    "highway": ["highway", "expressway", "हायवे", "हाईवे", "महामार्ग", "राजमार्ग"],
    "monsoon": ["monsoon", "baarish", "barish", "rain", "rains", "raining", "paus", "मानसून", "बारिश", "पावसाळा", "पाऊस"],
}

MAX_LEN = 2000
_EDGE = r"\w\u0900-\u097F"


def _compile(terms):
    ordered = sorted(set(terms), key=len, reverse=True)
    alt = "|".join(re.escape(t).replace(r"\ ", r"\s+") for t in ordered)
    return re.compile(rf"(?<![{_EDGE}])(?:{alt})(?![{_EDGE}])")


_CAT_RE = {k: _compile(v) for k, v in CATEGORY_TERMS.items()}
_URG_RE = {k: _compile(v) for k, v in URGENCY_TERMS.items()}
_FLAG_RE = {k: _compile(v) for k, v in FLAG_TERMS.items()}


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", text or "")[:MAX_LEN].lower()).strip()


def _spans(regex, text):
    return [(m.start(), m.end(), re.sub(r"\s+", " ", m.group(0))) for m in regex.finditer(text)]


def analyze_text(text: str) -> dict:
    """Return {categories, urgency, flags, matched} for a citizen's free-text description."""
    t = _normalize(text)
    cat_hits = {c: _spans(rx, t) for c, rx in _CAT_RE.items()}
    all_spans = [(s, e) for hits in cat_hits.values() for s, e, _ in hits]
    categories, matched_cats = [], {}
    for cat, hits in cat_hits.items():
        # a short term sitting inside a longer category phrase (e.g. "paani" in "paani bhar") does not count
        kept = [h for h in hits if not any(s <= h[0] and h[1] <= e and (e - s) > (h[1] - h[0]) for s, e in all_spans)]
        if kept:
            categories.append((len(kept), cat))
            matched_cats[cat] = sorted({h[2] for h in kept})
    order = list(CATEGORY_TERMS)
    categories.sort(key=lambda x: (-x[0], order.index(x[1])))

    urgency, matched_urg = None, []
    for level in ("CRITICAL", "HIGH"):
        hits = sorted({h[2] for h in _spans(_URG_RE[level], t)})
        if hits:
            urgency, matched_urg = level, hits
            break
    if urgency is None:
        urgency = "MEDIUM" if categories else "LOW"

    flags, matched_flags = [], {}
    for flag, rx in _FLAG_RE.items():
        hits = sorted({h[2] for h in _spans(rx, t)})
        if hits:
            flags.append(flag)
            matched_flags[flag] = hits

    return {
        "categories": [c for _, c in categories],
        "urgency": urgency,
        "flags": flags,
        "matched": {"categories": matched_cats, "urgency": matched_urg, "flags": matched_flags},
    }

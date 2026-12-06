"""Fetch everyday-OBJECT close-ups (mouse, keyboard, phone, remote, laptop, books...) from COCO val2017 for the router's 'other' class,
excluding every val2017 image already used (replays the earlier selections), and keep 100 as a HOLD-OUT test."""
import json, random, sys, zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import fetch_extra_data as fx   # seeds random with 42 like the first run
zpath, out = sys.argv[1], Path(sys.argv[2])
with zipfile.ZipFile(zpath) as z:
    data = json.loads(z.read("annotations/instances_val2017.json"))
cats = {c["id"]: c["name"] for c in data["categories"]}
size = {im["id"]: (im["width"], im["height"]) for im in data["images"]}
files = {im["id"]: im["file_name"] for im in data["images"]}
street = {"car", "bus", "truck", "motorcycle", "bicycle", "traffic light", "stop sign", "fire hydrant", "parking meter"}
by = {}; big = set()
for an in data["annotations"]:
    nm = cats[an["category_id"]]; by.setdefault(an["image_id"], set()).add(nm)
    if nm == "person":
        w, h = size[an["image_id"]]
        if an["bbox"][2] * an["bbox"][3] / (w * h) >= 0.20: big.add(an["image_id"])
st = [i for i, s in by.items() if s & street]; rest = [i for i in files if i not in set(st)]
fx.random.shuffle(st); fx.random.shuffle(rest)
used = set(st[:700]) | set(rest[:250])                     # first fetch
rng = random.Random(7)
people = sorted(i for i in big if i not in used); rng.shuffle(people)
ind_n = {"chair", "couch", "bed", "tv", "laptop", "oven", "refrigerator", "sink", "toilet", "book", "clock", "vase", "potted plant", "dining table", "microwave", "keyboard"}
indoor = sorted(i for i, s in by.items() if (s & ind_n) and not (s & street) and i not in used and i not in big); rng.shuffle(indoor)
used |= set(people[:550]) | set(indoor[:250])               # second fetch (people, indoor, hold-out people)
obj_n = {"mouse", "keyboard", "remote", "cell phone", "laptop", "book", "clock", "scissors", "toothbrush", "vase", "teddy bear", "tv", "umbrella", "backpack", "handbag", "tie", "hair drier"}
obj = sorted(i for i, s in by.items() if (s & obj_n) and not (s & street) and i not in used and i not in big)
rng2 = random.Random(5); rng2.shuffle(obj)
print("previously used:", len(used), "| available object photos:", len(obj))
url = lambda ids: [f"http://images.cocodataset.org/val2017/{files[i]}" for i in ids]
fx.fetch_many(url(obj[:300]), out / "other" / "coco_objects", "objects")
fx.fetch_many(url(obj[300:400]), out / "_holdout" / "objects", "holdout_objects")

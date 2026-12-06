"""Fetch MORE 'other' photos (people, indoor, animals) from COCO val2017 for the router, avoiding images already used.
It replays the exact random selection of fetch_extra_data.py (seed 42) to know which images were used, then picks NEW ones.
Also fetches a HOLD-OUT set of people photos that must never be trained on (a fair test of 'person -> other').
"""
import json, random, zipfile, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import fetch_extra_data as fx   # importing seeds random with 42, same as the first run

zpath = sys.argv[1]; out = Path(sys.argv[2])
with zipfile.ZipFile(zpath) as z:
    data = json.loads(z.read("annotations/instances_val2017.json"))
cats = {c["id"]: c["name"] for c in data["categories"]}
street_names = {"car", "bus", "truck", "motorcycle", "bicycle", "traffic light", "stop sign", "fire hydrant", "parking meter"}
by_img = {}; big_person = set(); size = {im["id"]: (im["width"], im["height"]) for im in data["images"]}
for an in data["annotations"]:
    by_img.setdefault(an["image_id"], set()).add(cats[an["category_id"]])
    if cats[an["category_id"]] == "person":
        w, h = size[an["image_id"]]
        if an["bbox"][2] * an["bbox"][3] / (w * h) >= 0.20:
            big_person.add(an["image_id"])
files = {im["id"]: im["file_name"] for im in data["images"]}
street = [i for i, s in by_img.items() if s & street_names]
rest = [i for i in files if i not in set(street)]
fx.random.shuffle(street); fx.random.shuffle(rest)           # same RNG sequence as the first run
used = set(street[:700]) | set(rest[:250])
print("previously used COCO images:", len(used))
rng = random.Random(7)
people = sorted(i for i in big_person if i not in used); rng.shuffle(people)
indoor_names = {"chair", "couch", "bed", "tv", "laptop", "oven", "refrigerator", "sink", "toilet", "book", "clock", "vase", "potted plant", "dining table", "microwave", "keyboard"}
indoor = sorted(i for i, s in by_img.items() if (s & indoor_names) and not (s & street_names) and i not in used and i not in big_person); rng.shuffle(indoor)
url = lambda ids: [f"http://images.cocodataset.org/val2017/{files[i]}" for i in ids]
print("available: people-closeup", len(people), "| indoor", len(indoor))
fx.fetch_many(url(people[:450]), out / "other" / "coco_people", "people")
fx.fetch_many(url(indoor[:250]), out / "other" / "coco_indoor", "indoor")
fx.fetch_many(url(people[450:550]), out / "_holdout" / "people", "holdout_people")

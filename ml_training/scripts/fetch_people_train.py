"""Fetch MORE people / selfie-like and indoor photos for the router's 'other' class from COCO train2017 (disjoint from val2017 hold-out).
Selects images where a person fills a big part of the frame (selfie-like) and indoor scenes; downloads, cleans, de-duplicates."""
import json, random, sys, zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import fetch_extra_data as fx

zpath, out = sys.argv[1], Path(sys.argv[2])
n_people, n_indoor = int(sys.argv[3]), int(sys.argv[4])
with zipfile.ZipFile(zpath) as z:
    data = json.loads(z.read("annotations/instances_train2017.json"))
cats = {c["id"]: c["name"] for c in data["categories"]}
size = {im["id"]: (im["width"], im["height"], im["file_name"]) for im in data["images"]}
street = {"car", "bus", "truck", "motorcycle", "bicycle", "traffic light", "stop sign", "fire hydrant", "parking meter"}
indoor_n = {"chair", "couch", "bed", "tv", "laptop", "oven", "refrigerator", "sink", "toilet", "book", "clock", "vase", "potted plant", "dining table", "microwave", "keyboard", "cell phone", "mouse", "remote"}
by = {}; big = {}
for an in data["annotations"]:
    iid = an["image_id"]; nm = cats[an["category_id"]]
    by.setdefault(iid, set()).add(nm)
    if nm == "person":
        w, h, _ = size[iid]; r = an["bbox"][2] * an["bbox"][3] / (w * h)
        big[iid] = max(big.get(iid, 0), r)
del data
rng = random.Random(11)
people = sorted(i for i, r in big.items() if r >= 0.25 and not (by[i] & street)); rng.shuffle(people)
indoor = sorted(i for i, s in by.items() if (s & indoor_n) and not (s & street) and i not in big); rng.shuffle(indoor)
print("available: selfie-like people", len(people), "| indoor", len(indoor))
url = lambda ids: ["http://images.cocodataset.org/train2017/" + size[i][2] for i in ids]
fx.fetch_many(url(people[:n_people]), out / "other" / "coco_people_train", "ptrain")
fx.fetch_many(url(indoor[:n_indoor]), out / "other" / "coco_indoor_train", "itrain")

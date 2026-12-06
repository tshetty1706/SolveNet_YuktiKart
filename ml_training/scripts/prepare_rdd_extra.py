"""Prepare EXTRA pothole training data from the RDD2020 train archive (Mendeley). TRAINING ONLY: the validation set is untouched.

What it adds (class D40 = pothole -> class 0):
  * POSITIVES: Japan and Czech photos that contain at least one D40 pothole.
  * NEGATIVES (hard negatives, empty label files): India / Japan / Czech photos that have NO D40 (cracks, plain road), so the detector
    learns not to draw boxes on them. India photos WITH D40 are skipped because they are already in our data.
Near-duplicates of any validation photo are dropped (no leakage). Photos are shrunk to at most 1280 px.
Writes: data/rdd_extra/{images,labels}/train and pothole_v2.yaml (old train sets + rdd_extra; same validation sets as pothole.yaml).

  python prepare_rdd_extra.py --tar _downloads/rdd/train.tar.gz --data data
"""
import argparse
import random
import tarfile
import xml.etree.ElementTree as ET
from pathlib import Path

from PIL import Image


def dhash(im, n=8):
    g = im.convert("L").resize((n + 1, n))
    px = list(g.tobytes()); b = 0
    for r in range(n):
        for c in range(n):
            b = (b << 1) | (px[r * (n + 1) + c] > px[r * (n + 1) + c + 1])
    return b


def country_of(name):
    for c in ("India", "Japan", "Czech"):
        if f"/{c}/" in "/" + name.replace("\\", "/"):
            return c
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tar", required=True)
    ap.add_argument("--data", default="data")
    ap.add_argument("--neg-india", type=int, default=1200)
    ap.add_argument("--neg-other", type=int, default=600)
    ap.add_argument("--seed", type=int, default=42)
    a = ap.parse_args()
    data = Path(a.data)
    img_dir = data / "rdd_extra" / "images" / "train"; lab_dir = data / "rdd_extra" / "labels" / "train"
    img_dir.mkdir(parents=True, exist_ok=True); lab_dir.mkdir(parents=True, exist_ok=True)

    # hashes of all validation photos (to avoid leakage)
    vh = []
    for d in ("final_pothole_dataset", "water_potholes_yolo"):
        for p in (data / d / "images" / "val").glob("*.jpg"):
            vh.append(dhash(Image.open(p)))
    print("validation photos hashed:", len(vh))

    # pass 1: read every annotation xml
    ann = {}
    with tarfile.open(a.tar, "r:*") as tf:
        for m in tf:
            if not (m.isfile() and m.name.lower().endswith(".xml")):
                continue
            c = country_of(m.name)
            if not c:
                continue
            try:
                root = ET.fromstring(tf.extractfile(m).read())
            except Exception:
                continue
            boxes = []; other = 0
            for o in root.iter("object"):
                nm = (o.findtext("name") or "").strip(); bb = o.find("bndbox")
                if bb is None:
                    continue
                if nm == "D40":
                    try:
                        boxes.append(tuple(float(bb.findtext(k)) for k in ("xmin", "ymin", "xmax", "ymax")))
                    except Exception:
                        pass
                else:
                    other += 1
            ann[(c, Path(m.name).stem)] = (boxes, other)
    cnt = {c: [sum(1 for k, v in ann.items() if k[0] == c and v[0]), sum(1 for k in ann if k[0] == c)] for c in ("India", "Japan", "Czech")}
    print("annotation files per country (with D40 / total):", cnt)

    rng = random.Random(a.seed)
    pos = sorted(k for k, v in ann.items() if k[0] in ("Japan", "Czech") and v[0])
    neg_in = sorted(k for k, v in ann.items() if k[0] == "India" and not v[0])
    neg_ot = sorted(k for k, v in ann.items() if k[0] in ("Japan", "Czech") and not v[0])
    rng.shuffle(neg_in); rng.shuffle(neg_ot)
    chosen = {k: "pos" for k in pos}
    chosen.update({k: "neg" for k in neg_in[:a.neg_india]}); chosen.update({k: "neg" for k in neg_ot[:a.neg_other]})
    print(f"selected: {len(pos)} positives (Japan+Czech D40), {min(len(neg_in), a.neg_india)} India negatives, {min(len(neg_ot), a.neg_other)} other negatives")

    # pass 2: extract the chosen images
    kept_pos = kept_neg = dropped = 0; boxes_total = 0
    with tarfile.open(a.tar, "r:*") as tf:
        for m in tf:
            if not (m.isfile() and m.name.lower().endswith((".jpg", ".jpeg", ".png"))):
                continue
            c = country_of(m.name); key = (c, Path(m.name).stem)
            if key not in chosen:
                continue
            try:
                im = Image.open(tf.extractfile(m)); im.load(); im = im.convert("RGB")
            except Exception:
                continue
            h = dhash(im)
            if any(bin(h ^ v).count("1") <= 2 for v in vh):
                dropped += 1
                continue
            W, H = im.size
            name = f"rdd2_{c}_{key[1]}"
            lines = []
            if chosen[key] == "pos":
                for (x1, y1, x2, y2) in ann[key][0]:
                    x1, x2 = sorted((max(0, x1), min(W, x2))); y1, y2 = sorted((max(0, y1), min(H, y2)))
                    w, hh = x2 - x1, y2 - y1
                    if w < 2 or hh < 2:
                        continue
                    lines.append(f"0 {(x1 + w / 2) / W:.6f} {(y1 + hh / 2) / H:.6f} {w / W:.6f} {hh / H:.6f}")
                if not lines:
                    continue
            im.thumbnail((1280, 1280))
            im.save(img_dir / f"{name}.jpg", quality=90)
            (lab_dir / f"{name}.txt").write_text("\n".join(lines))
            if chosen[key] == "pos":
                kept_pos += 1; boxes_total += len(lines)
            else:
                kept_neg += 1
    print(f"written: {kept_pos} positive photos ({boxes_total} boxes), {kept_neg} negative photos; dropped as near-duplicates of validation: {dropped}")

    (Path(".") / "pothole_v2.yaml").write_text(
        "path: D:/solvenet_hackathon/data\ntrain:\n  - final_pothole_dataset/images/train\n  - water_potholes_yolo/images/train\n  - rdd_extra/images/train\n"
        "val:\n  - final_pothole_dataset/images/val\n  - water_potholes_yolo/images/val\nnames:\n  0: pothole\n")
    print("wrote pothole_v2.yaml (same validation photos as pothole.yaml)")


if __name__ == "__main__":
    main()

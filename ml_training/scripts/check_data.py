"""Dataset readiness check: pairs, label format, empties, exact + near duplicates, leakage.
  python check_data.py --root D:/solvenet_hackathon/data
"""
import argparse, hashlib
from pathlib import Path
from collections import defaultdict
from PIL import Image

EXT = {".jpg", ".jpeg", ".png", ".webp"}


def dhash(p, n=8):
    try:
        im = Image.open(p).convert("L").resize((n + 1, n))
    except Exception:
        return None
    px = list(im.getdata())
    bits = 0
    for r in range(n):
        for c in range(n):
            bits = (bits << 1) | (px[r * (n + 1) + c] > px[r * (n + 1) + c + 1])
    return bits


def md5(p):
    return hashlib.md5(p.read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="D:/solvenet_hackathon/data")
    a = ap.parse_args()
    root = Path(a.root)
    det = ["final_pothole_dataset", "water_potholes_yolo"]
    allimgs = []  # (dataset, split, path)
    for d in det:
        print(f"\n== {d}")
        for split in ("train", "val"):
            imgs = sorted(p for p in (root / d / "images" / split).glob("*") if p.suffix.lower() in EXT)
            labs = root / d / "labels" / split
            miss = bad = empty = boxes = 0
            for p in imgs:
                allimgs.append((d, split, p))
                lf = labs / (p.stem + ".txt")
                if not lf.exists():
                    miss += 1
                    continue
                rows = [r.split() for r in lf.read_text().splitlines() if r.strip()]
                if not rows:
                    empty += 1
                for r in rows:
                    ok = len(r) == 5 and r[0] == "0" and all(0 <= float(x) <= 1 for x in r[1:]) and float(r[3]) > 0 and float(r[4]) > 0
                    bad += (not ok)
                    boxes += 1
            orphan = len([l for l in labs.glob("*.txt") if not any((root / d / "images" / split / (l.stem + e)).exists() for e in EXT)])
            print(f"  {split:5s} images={len(imgs):5d} boxes={boxes:5d} missing_label={miss} empty={empty} bad_rows={bad} orphan_labels={orphan}")

    print("\n== duplicates / leakage across ALL pothole images (exact md5 + near dHash<=2)")
    by_md5 = defaultdict(list)
    hashes = []
    for d, s, p in allimgs:
        by_md5[md5(p)].append((d, s, p.name))
        h = dhash(p)
        if h is not None:
            hashes.append((h, d, s, p.name))
    exact = [v for v in by_md5.values() if len(v) > 1]
    cross = [v for v in exact if len({(x[0], x[1]) for x in v}) > 1]
    print(f"  exact duplicate groups: {len(exact)}  (crossing train/val or datasets: {len(cross)})")
    near = 0; near_cross = 0
    # bucket by top 16 bits to avoid O(n^2)
    buckets = defaultdict(list)
    for h, d, s, n in hashes:
        buckets[h >> 48].append((h, d, s, n))
    for items in buckets.values():
        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                if bin(items[i][0] ^ items[j][0]).count("1") <= 2:
                    near += 1
                    if (items[i][1], items[i][2]) != (items[j][1], items[j][2]) and ("val" in (items[i][2], items[j][2])):
                        near_cross += 1
    print(f"  near-duplicate pairs (dHash<=2, within same top-bucket): {near}; involving a val image: {near_cross}")

    g = root / "garbage_classification" / "images"
    if g.exists():
        print("\n== garbage_classification")
        tot = 0
        for split in ("train", "val"):
            row = {c.name: len([p for p in c.glob("*") if p.suffix.lower() in EXT]) for c in sorted((g / split).iterdir()) if c.is_dir()}
            tot += sum(row.values())
            print(f"  {split}: {sum(row.values())} images, {len(row)} classes")
        print(f"  total {tot}")
        tr = {p.name for c in (g / 'train').iterdir() for p in c.glob('*')}
        va = {p.name for c in (g / 'val').iterdir() for p in c.glob('*')}
        print(f"  filename overlap train/val: {len(tr & va)}")


if __name__ == "__main__":
    main()

"""Remove leakage/duplicates from the pothole data by MOVING files to data/_quarantine (reversible).
Keeps the train copy when a val image duplicates a train image. Exact md5 + near-duplicate dHash<=2.
  python dedupe_data.py            # dry run
  python dedupe_data.py --apply
"""
import argparse, hashlib, shutil
from pathlib import Path
from collections import defaultdict
from PIL import Image

EXT = {".jpg", ".jpeg", ".png", ".webp"}
DET = ["final_pothole_dataset", "water_potholes_yolo"]


def dhash(p, n=8):
    im = Image.open(p).convert("L").resize((n + 1, n))
    px = list(im.tobytes())
    bits = 0
    for r in range(n):
        for c in range(n):
            bits = (bits << 1) | (px[r * (n + 1) + c] > px[r * (n + 1) + c + 1])
    return bits


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="D:/solvenet_hackathon/data")
    ap.add_argument("--apply", action="store_true")
    a = ap.parse_args()
    root = Path(a.root)
    items = []  # (rank, dataset, split, path, md5, dhash); train ranks before val so train copy is kept
    for d in DET:
        for split in ("train", "val"):
            for p in sorted((root / d / "images" / split).glob("*")):
                if p.suffix.lower() in EXT:
                    items.append((0 if split == "train" else 1, d, split, p, hashlib.md5(p.read_bytes()).hexdigest(), dhash(p)))
    items.sort(key=lambda x: (x[0], str(x[3])))
    drop = {}
    seen_md5 = {}
    kept = []  # list of (dhash, item)
    buckets = defaultdict(list)
    for it in items:
        rank, d, s, p, m, h = it
        reason = None
        if m in seen_md5:
            reason = f"exact duplicate of {seen_md5[m].name}"
        else:
            for h2, p2 in buckets[h >> 48]:
                if bin(h ^ h2).count("1") <= 2:
                    reason = f"near-duplicate of {p2.name}"
                    break
        if reason:
            drop[p] = (d, s, reason)
        else:
            seen_md5[m] = p
            buckets[h >> 48].append((h, p))
    by_split = defaultdict(int)
    for p, (d, s, r) in drop.items():
        by_split[(d, s)] += 1
    print("to quarantine:", len(drop), dict(by_split))
    if not a.apply:
        print("dry run; use --apply")
        return
    q = root / "_quarantine"
    for p, (d, s, r) in drop.items():
        for kind, f in (("images", p), ("labels", root / d / "labels" / s / (p.stem + ".txt"))):
            dst = q / d / s / kind
            dst.mkdir(parents=True, exist_ok=True)
            if f.exists():
                shutil.move(str(f), str(dst / f.name))
    (q / "log.txt").write_text("\n".join(f"{d}/{s}/{p.name}: {r}" for p, (d, s, r) in drop.items()))
    print("moved to", q)


if __name__ == "__main__":
    main()

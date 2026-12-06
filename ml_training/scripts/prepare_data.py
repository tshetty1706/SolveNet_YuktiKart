"""Build YAML + router-classifier dataset for training from zero.

Usage (from anywhere):
  python prepare_data.py --processed D:/solvenet_hackathon/data --out D:/solvenet_hackathon \
      --water-dir D:/data/waterlogging_images --other-dir D:/data/other_images

Creates:
  <out>/pothole.yaml                       detector dataset (potholes, 1 class)
  <out>/router/{train,val}/<class>/*.jpg   4-class router: pothole, garbage, waterlogging, other
Images are COPIED (small) so the originals stay untouched.
"""
import argparse, random, shutil
from pathlib import Path

EXT = {".jpg", ".jpeg", ".png", ".webp"}
random.seed(42)


def imgs(folder: Path):
    return sorted(p for p in folder.rglob("*") if p.suffix.lower() in EXT) if folder.exists() else []


def copy_many(files, dst: Path, prefix: str):
    dst.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(files):
        shutil.copy2(f, dst / f"{prefix}_{i:05d}{f.suffix.lower()}")


def split(files, val_frac=0.2):
    files = list(files)
    random.shuffle(files)
    k = int(len(files) * val_frac)
    return files[k:], files[:k]


def roboflow_by_source(folder: Path, val_frac=0.2):
    """Roboflow exports often contain several augmented copies of ONE source photo, spread over train/valid/test
    (leakage). Group by source name (strip the .rf.<hash> suffix), split by SOURCE, so all copies of a photo stay together.
    Val gets ONE copy per source; train gets all copies of its sources."""
    import re
    groups = {}
    for s in ("train", "valid", "val", "test"):
        for p in imgs(folder / s / "images"):
            groups.setdefault(re.sub(r"\.rf\.[0-9a-f]+$", "", p.stem), []).append(p)
    keys = sorted(groups)
    random.shuffle(keys)
    k = int(len(keys) * val_frac)
    val_keys, train_keys = keys[:k], keys[k:]
    tr = [p for key in train_keys for p in groups[key]]
    va = [groups[key][0] for key in val_keys]
    print(f"  roboflow folder {folder.name}: {len(keys)} unique source photos -> train sources={len(train_keys)} (images={len(tr)}), val sources={len(val_keys)}")
    return tr, va


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--processed", required=True, help="training_set/processed folder")
    ap.add_argument("--out", required=True)
    ap.add_argument("--water-dir", help="folder of waterlogging images (from Roboflow)")
    ap.add_argument("--other-dir", nargs="+", help="one or more folders of 'other' images: roads, buildings, people, vehicles")
    ap.add_argument("--garbage-extra-dir", nargs="*", default=[], help="folders of street-scene garbage photos (added FIRST, so they are never cut by the cap)")
    ap.add_argument("--cap", type=int, default=3000, help="max images per router class")
    ap.add_argument("--garbage-cap", type=int, default=None, help="separate (smaller) cap for the garbage class so street piles dominate")
    ap.add_argument("--dry-run", action="store_true", help="only print counts, copy nothing")
    ap.add_argument("--garbage-exclude", nargs="*", default=[], help="Kaggle garbage source classes to leave out of the router garbage class, e.g. clothes shoes")
    a = ap.parse_args()

    proc, out = Path(a.processed), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    # ---- detector yaml (reads the existing YOLO folders in place) ----
    ph = proc / "final_pothole_dataset"
    wp = proc / "water_potholes_yolo"
    y = f"""path: {proc.as_posix()}
train:
  - final_pothole_dataset/images/train
  - water_potholes_yolo/images/train
val:
  - final_pothole_dataset/images/val
  - water_potholes_yolo/images/val
names:
  0: pothole
"""
    (out / "pothole.yaml").write_text(y)
    print("wrote", out / "pothole.yaml")

    # ---- router classifier dataset ----
    r = out / "router"
    if r.exists():
        shutil.rmtree(r)

    pot_tr = imgs(ph / "images/train") + imgs(wp / "images/train")
    pot_va = imgs(ph / "images/val") + imgs(wp / "images/val")
    random.shuffle(pot_tr); random.shuffle(pot_va)
    gar_tr = imgs(proc / "garbage_classification/images/train")
    gar_va = imgs(proc / "garbage_classification/images/val")
    random.shuffle(gar_tr); random.shuffle(gar_va)
    if a.garbage_exclude:
        import csv
        meta = proc / "garbage_classification" / "metadata.csv"
        bad = {r["filename"] for r in csv.DictReader(open(meta, encoding="utf-8")) if r["source_class"] in set(a.garbage_exclude)}
        b4 = (len(gar_tr), len(gar_va))
        gar_tr = [p for p in gar_tr if p.name not in bad]; gar_va = [p for p in gar_va if p.name not in bad]
        print(f"  garbage: excluded {a.garbage_exclude}: train {b4[0]}->{len(gar_tr)}, val {b4[1]}->{len(gar_va)}")
    if a.garbage_extra_dir:
        st = [p for d in a.garbage_extra_dir for p in imgs(Path(d))]
        st_tr, st_va = split(st)
        # street photos first, then fill the cap with Kaggle single-item photos
        gar_tr = st_tr + gar_tr[: max(0, a.cap - len(st_tr))]
        gar_va = st_va + gar_va[: max(0, a.cap // 4 - len(st_va))]
        print(f"  garbage: {len(st_tr)} street train + {len(st_va)} street val added")

    classes = {
        "pothole": (pot_tr, pot_va),
        "garbage": (gar_tr, gar_va),
    }
    for name, d in (("waterlogging", a.water_dir), ("other", a.other_dir)):
        if name == "other" and d:
            files = [p for x in d for p in imgs(Path(x))]
            tr, va = split(files)
            classes[name] = (tr, va)
        elif d:
            if (Path(d) / "train" / "images").exists() or any((c / "train" / "images").exists() for c in Path(d).iterdir() if c.is_dir()):
                tr, va = [], []
                subs = [Path(d)] if (Path(d) / "train" / "images").exists() else [c for c in Path(d).iterdir() if (c / "train" / "images").exists()]
                for sub in subs:
                    a1, b1 = roboflow_by_source(sub)
                    tr += a1; va += b1
            else:
                tr, va = split(imgs(Path(d)))
            classes[name] = (tr, va)
        else:
            print(f"WARNING: no --{name.replace('logging','')}-dir given; class '{name}' will be missing")

    for name, (tr, va) in classes.items():
        cap = a.garbage_cap if (name == "garbage" and a.garbage_cap) else a.cap
        tr, va = tr[:cap], va[: max(1, cap // 4)]
        if a.dry_run:
            print(f"{name:13s} train={len(tr):5d} val={len(va):5d} (dry run)")
            continue
        copy_many(tr, r / "train" / name, name)
        copy_many(va, r / "val" / name, name)
        print(f"{name:13s} train={len(tr):5d} val={len(va):5d}")
    print("router dataset at", r)


if __name__ == "__main__":
    main()





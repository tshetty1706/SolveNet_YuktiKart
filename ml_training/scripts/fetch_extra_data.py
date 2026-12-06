"""Download extra public training images (no login needed) and clean them.

Outputs (all re-encoded as <=640px JPEG, near-duplicates removed):
  data_extra/other/coco_street      COCO val2017 street scenes (car/bus/truck/bike/traffic light...)   -> router class "other"
  data_extra/other/coco_general     COCO val2017 everyday scenes (people, indoor, animals...)          -> router class "other"
  data_extra/other/hf_no_pothole    taroii/pothole-detection "no pothole" road photos                  -> "other" + detector negatives
  data_extra/garbage_street/trash_detection   Akhila-9849/trash_detection (CC BY 4.0)                 -> router class "garbage"
  data_extra/garbage_street/street_garbage    Shynuaa/Street-garbage (MIT)                            -> router class "garbage"

Run with isolated Python (downloaded data is untrusted):
  .\\env\\Scripts\\python.exe -I scripts\\fetch_extra_data.py --coco-zip <annotations zip> --out D:/solvenet_hackathon/data_extra
"""
import argparse, io, json, random, time, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen

from PIL import Image

random.seed(42)
UA = {"User-Agent": "Mozilla/5.0 (research dataset fetch)"}


def http(url, tries=3, timeout=40):
    for i in range(tries):
        try:
            with urlopen(Request(url, headers=UA), timeout=timeout) as r:
                return r.read()
        except Exception:
            time.sleep(1.5 * (i + 1))
    return None


def dhash(im, n=8):
    g = im.convert("L").resize((n + 1, n))
    px = list(g.tobytes())
    b = 0
    for r in range(n):
        for c in range(n):
            b = (b << 1) | (px[r * (n + 1) + c] > px[r * (n + 1) + c + 1])
    return b


def save_clean(raw, dst: Path):
    """Decode with PIL, drop metadata, cap size, re-save as JPEG. Returns dhash or None."""
    try:
        im = Image.open(io.BytesIO(raw))
        im.load()
        im = im.convert("RGB")
        if min(im.size) < 120:
            return None
        im.thumbnail((640, 640))
        im.save(dst, "JPEG", quality=88)
        return dhash(im)
    except Exception:
        return None


def fetch_many(urls, outdir: Path, prefix: str, workers=8):
    outdir.mkdir(parents=True, exist_ok=True)
    hashes = []
    kept = 0

    def one(i_url):
        i, url = i_url
        raw = http(url)
        if raw is None:
            return None
        tmp = outdir / f"{prefix}_{i:05d}.jpg"
        h = save_clean(raw, tmp)
        return (tmp, h)

    with ThreadPoolExecutor(workers) as ex:
        results = list(ex.map(one, list(enumerate(urls))))
    buckets = {}
    dup = bad = 0
    for res in results:
        if res is None or res[1] is None:
            bad += 1
            if res and res[0].exists():
                res[0].unlink()
            continue
        p, h = res
        near = any(bin(h ^ h2).count("1") <= 2 for h2 in buckets.get(h >> 48, []))
        if near:
            p.unlink()
            dup += 1
        else:
            buckets.setdefault(h >> 48, []).append(h)
            kept += 1
    print(f"  {outdir.name}: requested={len(urls)} kept={kept} near-duplicates removed={dup} failed={bad}")
    return kept


def hf_files(dataset, pred):
    j = json.loads(http(f"https://huggingface.co/api/datasets/{dataset}"))
    return [s["rfilename"] for s in j["siblings"] if pred(s["rfilename"])]


def hf_urls(dataset, names):
    return [f"https://huggingface.co/datasets/{dataset}/resolve/main/{quote(n)}" for n in names]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="D:/solvenet_hackathon/data_extra")
    ap.add_argument("--coco-zip", required=True)
    ap.add_argument("--coco-street", type=int, default=700)
    ap.add_argument("--coco-general", type=int, default=250)
    ap.add_argument("--trash", type=int, default=800)
    ap.add_argument("--street-garbage", type=int, default=600)
    ap.add_argument("--only", default="", help="comma list: coco,nopothole,trash,street")
    a = ap.parse_args()
    out = Path(a.out)
    only = set(x for x in a.only.split(",") if x)
    want = lambda k: not only or k in only
    IMG = (".jpg", ".jpeg", ".png", ".webp")

    if want("coco"):
        print("COCO val2017 (street scenes + everyday scenes)")
        with zipfile.ZipFile(a.coco_zip) as z:
            data = json.loads(z.read("annotations/instances_val2017.json"))
        cats = {c["id"]: c["name"] for c in data["categories"]}
        street_names = {"car", "bus", "truck", "motorcycle", "bicycle", "traffic light", "stop sign", "fire hydrant", "parking meter"}
        by_img = {}
        for an in data["annotations"]:
            by_img.setdefault(an["image_id"], set()).add(cats[an["category_id"]])
        files = {im["id"]: im["file_name"] for im in data["images"]}
        street = [i for i, s in by_img.items() if s & street_names]
        rest = [i for i in files if i not in set(street)]
        random.shuffle(street); random.shuffle(rest)
        mk = lambda ids: [f"http://images.cocodataset.org/val2017/{files[i]}" for i in ids]
        fetch_many(mk(street[: a.coco_street]), out / "other" / "coco_street", "coco_street")
        fetch_many(mk(rest[: a.coco_general]), out / "other" / "coco_general", "coco_general")

    if want("nopothole"):
        print("taroii/pothole-detection: 'no pothole' road photos")
        names = hf_files("taroii/pothole-detection", lambda n: "no pothole" in n.lower() and n.lower().endswith(IMG))
        fetch_many(hf_urls("taroii/pothole-detection", names), out / "other" / "hf_no_pothole", "nopothole")

    if want("trash"):
        print("Akhila-9849/trash_detection (CC BY 4.0)")
        names = hf_files("Akhila-9849/trash_detection", lambda n: n.lower().endswith(IMG))
        random.shuffle(names)
        fetch_many(hf_urls("Akhila-9849/trash_detection", names[: a.trash]), out / "garbage_street" / "trash_detection", "trash")

    if want("street"):
        print("Shynuaa/Street-garbage (MIT)")
        names = hf_files("Shynuaa/Street-garbage", lambda n: n.startswith("coco/train/images/") and n.lower().endswith(IMG))
        random.shuffle(names)
        fetch_many(hf_urls("Shynuaa/Street-garbage", names[: a.street_garbage]), out / "garbage_street" / "street_garbage", "street")


if __name__ == "__main__":
    main()

"""Create webcam / low-light style degraded copies so the router learns that image QUALITY does not decide the class.
  --train-frac F : add degraded copies of a fraction F of router/train images (every class equally, suffix _deg)
  --make-eval    : write degraded copies of router/val and the hold-out sets into router_val_deg/ and data_extra/_holdout_deg/ for testing
"""
import argparse, random, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

def degrade(im, rng):
    w, h = im.size
    im = ImageEnhance.Brightness(im).enhance(rng.uniform(0.35, 0.85))
    im = ImageEnhance.Contrast(im).enhance(rng.uniform(0.7, 1.1))
    a = np.asarray(im).astype(np.float32)
    a[..., 0] *= rng.uniform(0.95, 1.2); a[..., 2] *= rng.uniform(0.75, 1.0)          # warm tint
    a += np.random.default_rng(rng.randrange(1 << 30)).normal(0, rng.uniform(4, 14), a.shape)  # sensor noise
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8"))
    s = rng.uniform(0.3, 0.6)
    im = im.resize((max(64, int(w * s)), max(64, int(h * s))), Image.BILINEAR).resize((w, h), Image.BILINEAR)  # low resolution
    if rng.random() < 0.5: im = im.filter(ImageFilter.GaussianBlur(rng.uniform(0.5, 1.5)))
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=int(rng.uniform(25, 60))); buf.seek(0)
    return Image.open(buf).convert("RGB")

EXT = {".jpg", ".jpeg", ".png"}
def imgs(d): return sorted(p for p in Path(d).glob("*") if p.suffix.lower() in EXT)

ap = argparse.ArgumentParser()
ap.add_argument("--train-frac", type=float, default=0.0)
ap.add_argument("--make-eval", action="store_true")
a = ap.parse_args()
rng = random.Random(123)
if a.train_frac > 0:
    for cdir in sorted(Path("router/train").iterdir()):
        files = imgs(cdir); pick = rng.sample(files, int(len(files) * a.train_frac))
        for i, p in enumerate(pick):
            degrade(Image.open(p).convert("RGB"), rng).save(cdir / f"{p.stem}_deg{i}.jpg", quality=90)
        print("train", cdir.name, "+", len(pick), "degraded copies")
if a.make_eval:
    for cdir in sorted(Path("router/val").iterdir()):
        out = Path("router_val_deg") / cdir.name; out.mkdir(parents=True, exist_ok=True)
        for p in imgs(cdir): degrade(Image.open(p).convert("RGB"), rng).save(out / f"{p.stem}.jpg", quality=90)
    for name in ("people", "objects"):
        out = Path("data_extra/_holdout_deg") / name; out.mkdir(parents=True, exist_ok=True)
        for p in imgs(f"data_extra/_holdout/{name}"): degrade(Image.open(p).convert("RGB"), rng).save(out / f"{p.stem}.jpg", quality=90)
    print("degraded evaluation sets written")

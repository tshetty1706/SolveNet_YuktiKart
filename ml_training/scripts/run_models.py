"""Run BOTH trained models on a photo or a folder of photos, from the terminal.

  .\\env\\Scripts\\python.exe scripts\\run_models.py <photo or folder>
  .\\env\\Scripts\\python.exe scripts\\run_models.py test_pack
  .\\env\\Scripts\\python.exe scripts\\run_models.py C:\\path\\to\\my_photo.jpg --conf 0.25 --device cpu

Prints, for every photo:
  ROUTER   -> the category it suggests (garbage / other / pothole / waterlogging) with its probabilities
  DETECTOR -> how many potholes it found, with a confidence for each box
Saves the photo with the boxes drawn to  runs\\demo_out\\  so you can open and look at it.
"""
import argparse
from pathlib import Path

from ultralytics import YOLO

EXT = {".jpg", ".jpeg", ".png", ".webp"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("path", help="a photo, or a folder of photos")
    ap.add_argument("--detector", default="handoff/pothole_best.pt")
    ap.add_argument("--router", default="handoff/router_v5_best.pt")
    ap.add_argument("--conf", type=float, default=0.25, help="detector confidence threshold (app default 0.25)")
    ap.add_argument("--device", default="cpu", help="cpu or 0 (GPU)")
    ap.add_argument("--out", default="runs/demo_out")
    a = ap.parse_args()

    p = Path(a.path)
    files = [p] if p.is_file() else sorted(x for x in p.rglob("*") if x.suffix.lower() in EXT)
    if not files:
        raise SystemExit(f"No photos found in {p}")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    router = YOLO(a.router)      # classification model (4 classes)
    detector = YOLO(a.detector)  # detection model (potholes)
    print(f"Router : {a.router}   classes: {list(router.names.values())}")
    print(f"Detector: {a.detector}   conf >= {a.conf}\n")

    for f in files:
        r = router.predict(str(f), imgsz=224, device=a.device, verbose=False)[0]
        probs = {router.names[i]: float(v) for i, v in enumerate(r.probs.data)}
        top = max(probs, key=probs.get)
        d = detector.predict(str(f), conf=a.conf, iou=0.45, imgsz=640, device=a.device, verbose=False)[0]
        n = len(d.boxes)
        confs = ", ".join(f"{float(c):.2f}" for c in d.boxes.conf) if n else "-"
        print(f"{f.name}")
        print(f"   ROUTER   : {top}  ({probs[top]:.2f})   all: " + "  ".join(f"{k} {v:.2f}" for k, v in sorted(probs.items(), key=lambda kv: -kv[1])))
        print(f"   DETECTOR : {n} pothole(s) found   confidences: {confs}")
        d.save(filename=str(out / f"{f.stem}_boxes.jpg"))
    print(f"\nAnnotated photos saved in: {out.resolve()}")


if __name__ == "__main__":
    main()

"""Full accuracy report for BOTH models on the validation / hold-out photos (photos the models never trained on).

  .\\env\\Scripts\\python.exe scripts\\model_report.py              # full report (about 2-4 minutes)
  .\\env\\Scripts\\python.exe scripts\\model_report.py --quick      # small subset, about 30 seconds
  .\\env\\Scripts\\python.exe scripts\\model_report.py --router-only
  .\\env\\Scripts\\python.exe scripts\\model_report.py --detector-only

DETECTOR (potholes): precision, recall, mAP@50, mAP@50-95 on the 543 validation photos.
ROUTER (4 classes) : overall accuracy, per-class precision / recall / F1 and a confusion matrix on clean validation,
                     dim/noisy ("degraded") validation, and the held-out people / object photos.
The report is also saved to runs\\model_report.txt
"""
import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

LINES = []


def out(s=""):
    print(s)
    LINES.append(s)


def list_images(folder, limit=None):
    fs = [str(p) for p in sorted(Path(folder).glob("*")) if p.suffix.lower() in (".jpg", ".jpeg", ".png")]
    return fs[:limit] if limit else fs


def detector_report(path, device, quick):
    from ultralytics import YOLO
    d = YOLO(path)
    n_par = sum(p.numel() for p in d.model.parameters())
    out("=" * 78)
    out(f"DETECTOR  {path}   ({n_par/1e6:.2f} M parameters, {Path(path).stat().st_size/1e6:.1f} MB)")
    out("Task: find and box potholes.  Validation set: 543 photos (primary + water-pothole sets), never trained on.")
    std = d.val(data="pothole.yaml", imgsz=640, batch=16, device=device, conf=0.001, iou=0.6, plots=False, verbose=False,
                project="runs/_tmp", name="std", exist_ok=True)
    app = d.val(data="pothole.yaml", imgsz=640, batch=16, device=device, conf=0.25, iou=0.45, plots=False, verbose=False,
                project="runs/_tmp", name="app", exist_ok=True)
    out("")
    out("Standard scores (all confidence levels, as used in papers):")
    out(f"   mAP@50     = {std.box.map50:.3f}   (how well boxes overlap real potholes, 50% overlap needed)")
    out(f"   mAP@50-95  = {std.box.map:.3f}   (stricter: tighter boxes needed)")
    out(f"   precision  = {std.box.mp:.3f}   recall = {std.box.mr:.3f}   (at the best confidence setting)")
    out("What the APP sees (confidence threshold 0.25, same as the app):")
    out(f"   precision  = {app.box.mp:.3f}   -> of the boxes it draws, about {100*app.box.mp:.0f}% are real potholes")
    out(f"   recall     = {app.box.mr:.3f}   -> it finds about {100*app.box.mr:.0f}% of all real potholes")
    out(f"Speed per photo (this machine): {sum(std.speed.values()):.1f} ms")
    if not quick:
        for name, sub in (("Primary set (Chitholian + RDD2020 India), 429 photos", "final_pothole_dataset"),
                          ("Water-filled pothole set, 114 photos", "water_potholes_yolo")):
            y = Path("runs/_tmp") / f"{sub}.yaml"
            y.parent.mkdir(parents=True, exist_ok=True)
            y.write_text(f"path: D:/solvenet_hackathon/data\ntrain: {sub}/images/train\nval: {sub}/images/val\nnames:\n  0: pothole\n")
            r = d.val(data=str(y), imgsz=640, batch=16, device=device, conf=0.001, iou=0.6, plots=False, verbose=False,
                      project="runs/_tmp", name=sub, exist_ok=True)
            out(f"   {name}: precision {r.box.mp:.3f}  recall {r.box.mr:.3f}  mAP@50 {r.box.map50:.3f}  mAP@50-95 {r.box.map:.3f}")


def router_report(path, device, quick):
    from ultralytics import YOLO
    m = YOLO(path)
    names = [m.names[i] for i in sorted(m.names)]
    n_par = sum(p.numel() for p in m.model.parameters())
    out("")
    out("=" * 78)
    out(f"ROUTER  {path}   ({n_par/1e6:.2f} M parameters, {Path(path).stat().st_size/1e6:.1f} MB)")
    out(f"Task: say which kind of problem a photo shows. Classes: {names}")

    def predict(files):
        res = []
        for i in range(0, len(files), 64):
            for x in m.predict(files[i:i + 64], imgsz=224, device=device, verbose=False):
                res.append((m.names[x.probs.top1], float(x.probs.top1conf)))
        return res

    lim = 60 if quick else None

    def matrix(root, title):
        conf = defaultdict(Counter)
        for c in names:
            for lab, _ in predict(list_images(f"{root}/{c}", lim)):
                conf[c][lab] += 1
        out("")
        out(f"{title}   (rows = TRUE class, columns = what the router said)")
        out("   " + f"{'':13s}" + "".join(f"{n:>13s}" for n in names) + f"{'recall':>10s}")
        tot = ok = 0
        f1s = []
        for c in names:
            n = sum(conf[c].values()); k = conf[c][c]; tot += n; ok += k
            out("   " + f"{c:13s}" + "".join(f"{conf[c][p]:13d}" for p in names) + f"{100*k/max(n,1):9.1f}%")
        out("   per class:  precision / recall / F1")
        for c in names:
            tp = conf[c][c]; fp = sum(conf[o][c] for o in names if o != c); fn = sum(conf[c][o] for o in names if o != c)
            p = tp / max(tp + fp, 1); r = tp / max(tp + fn, 1); f = 2 * p * r / max(p + r, 1e-9); f1s.append(f)
            out(f"      {c:13s} {100*p:5.1f}% / {100*r:5.1f}% / {100*f:5.1f}%")
        out(f"   OVERALL ACCURACY = {ok}/{tot} = {100*ok/max(tot,1):.1f}%    macro-F1 = {100*sum(f1s)/len(f1s):.1f}%")

    matrix("router/val", "CLEAN validation photos")
    if Path("router_val_deg").exists():
        matrix("router_val_deg", "DIM / NOISY / LOW-RES (webcam-style) validation photos")
    out("")
    out("Hold-out photos the router never saw (correct answer = 'other'):")
    for t, d in (("people", "data_extra/_holdout/people"), ("everyday objects", "data_extra/_holdout/objects"),
                 ("people, dim/noisy", "data_extra/_holdout_deg/people"), ("objects, dim/noisy", "data_extra/_holdout_deg/objects")):
        if Path(d).exists():
            r = predict(list_images(d, lim)); c = Counter(l for l, _ in r)
            out(f"   {t:22s} {c['other']}/{len(r)} = {100*c['other']/len(r):.0f}% correct   wrong: {dict((k, v) for k, v in c.items() if k != 'other')}")
    pk = sorted(Path("test_pack").glob("*.jpg"))
    if pk:
        r = predict([str(p) for p in pk])
        good = sum(1 for p, (l, _) in zip(pk, r) if l == p.stem.rsplit("_", 1)[0])
        out(f"   test_pack (13 labelled photos)  {good}/{len(pk)} correct")
    # how much to trust its confidence
    allv = []
    for c in names:
        for lab, cf in predict(list_images(f"router/val/{c}", lim)):
            allv.append((cf, lab == c))
    out("")
    out("How much to trust its confidence (clean validation):")
    for lo, hi in ((0.9, 1.01), (0.7, 0.9), (0.5, 0.7), (0.0, 0.5)):
        s = [ok for cf, ok in allv if lo <= cf < hi]
        if s:
            out(f"   confidence {lo:.1f} - {min(hi,1.0):.1f}: {len(s):5d} photos, right {100*sum(s)/len(s):.0f}% of the time")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--detector", default="handoff/pothole_best.pt")
    ap.add_argument("--router", default="handoff/router_v5_best.pt")
    ap.add_argument("--device", default="0", help="0 = GPU, cpu = CPU")
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--router-only", action="store_true")
    ap.add_argument("--detector-only", action="store_true")
    a = ap.parse_args()
    dev = a.device if a.device == "cpu" else int(a.device)
    out("SolveNet model report - photos below were NEVER used for training" + ("   [QUICK MODE: small subset]" if a.quick else ""))
    if not a.router_only:
        detector_report(a.detector, dev, a.quick)
    if not a.detector_only:
        router_report(a.router, dev, a.quick)
    out("")
    out("Note: these are measured on our own validation photos, not yet on real citizens' phone photos.")
    Path("runs").mkdir(exist_ok=True)
    Path("runs/model_report.txt").write_text("\n".join(LINES), encoding="utf-8")
    print("\nSaved to runs\\model_report.txt")


if __name__ == "__main__":
    main()

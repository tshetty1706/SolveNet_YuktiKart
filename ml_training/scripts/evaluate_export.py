"""Evaluate a trained detector, run it on your own test photos, and export ONNX.
  python evaluate_export.py --weights D:/solvenet_hackathon/runs/pothole_scratch/weights/best.pt \
        --data D:/solvenet_hackathon/pothole.yaml --photos D:/solvenet_hackathon/my_test_photos
"""
import argparse


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--photos", help="folder of YOUR OWN photos (never used in training)")
    ap.add_argument("--conf", type=float, default=0.25)
    ap.add_argument("--onnx", action="store_true", help="also export ONNX (lighter to host)")
    a = ap.parse_args()

    from ultralytics import YOLO
    m = YOLO(a.weights)
    r = m.val(data=a.data, device=0)
    print(f"precision={r.box.mp:.3f} recall={r.box.mr:.3f} mAP50={r.box.map50:.3f} mAP50-95={r.box.map:.3f}")
    if a.photos:
        m.predict(a.photos, conf=a.conf, save=True, device=0, project="D:/solvenet_hackathon/runs", name="own_photos", exist_ok=True)
        print("annotated predictions saved to D:/solvenet_hackathon/runs/own_photos : look at them by eye")
    if a.onnx:
        print("exported:", m.export(format="onnx", imgsz=640))


if __name__ == "__main__":
    main()



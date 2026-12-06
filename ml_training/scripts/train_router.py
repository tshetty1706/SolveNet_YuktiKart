"""Train the 4-class ROUTER classifier (pothole / garbage / waterlogging / other) from zero.
  python train_router.py --data D:/solvenet_hackathon/router --epochs 80
Uses the Ultralytics classifier (random init). A MobileNetV3 alternative is in the guide.
"""
import argparse


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="D:/solvenet_hackathon/router")
    ap.add_argument("--epochs", type=int, default=80)
    ap.add_argument("--imgsz", type=int, default=224)
    ap.add_argument("--batch", type=int, default=64)
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--project", default="D:/solvenet_hackathon/runs")
    ap.add_argument("--name", default="router_scratch")
    ap.add_argument("--smoke", action="store_true")
    a = ap.parse_args()

    import torch
    from ultralytics import YOLO
    assert torch.cuda.is_available(), "CUDA not available: see 09_LOCAL_TRAINING_GUIDE.md step 2"

    model = YOLO("yolov8n-cls.yaml")  # random init
    kw = dict(data=a.data, pretrained=False, imgsz=a.imgsz, batch=a.batch, device=0,
              workers=a.workers, project=a.project, name=a.name, exist_ok=True,
              patience=20, plots=True)
    if a.smoke:
        kw.update(epochs=1, fraction=0.05, name="router_smoke")
    else:
        kw.update(epochs=a.epochs)
    model.train(**kw)


if __name__ == "__main__":
    main()




"""Train the pothole DETECTOR from zero (random init) on the local NVIDIA GPU.
  python train_pothole.py --data D:/solvenet_hackathon/pothole.yaml --epochs 150
Resume after an interruption:  python train_pothole.py --resume
"""
import argparse
from pathlib import Path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="D:/solvenet_hackathon/pothole.yaml")
    ap.add_argument("--epochs", type=int, default=150)
    ap.add_argument("--imgsz", type=int, default=640)
    ap.add_argument("--batch", type=int, default=16)   # raise to 32 if VRAM allows
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--project", default="D:/solvenet_hackathon/runs")
    ap.add_argument("--name", default="pothole_scratch")
    ap.add_argument("--resume", action="store_true")
    ap.add_argument("--smoke", action="store_true", help="tiny sanity run")
    a = ap.parse_args()

    import torch
    from ultralytics import YOLO
    assert torch.cuda.is_available(), "CUDA not available: see 09_LOCAL_TRAINING_GUIDE.md step 2"
    print("GPU:", torch.cuda.get_device_name(0), "| torch", torch.__version__)

    last = Path(a.project) / a.name / "weights" / "last.pt"
    if a.resume:
        YOLO(str(last)).train(resume=True)
        return

    model = YOLO("yolov8n.yaml")  # architecture only -> random weights = training from zero
    kw = dict(data=a.data, pretrained=False, imgsz=a.imgsz, batch=a.batch, device=0,
              workers=a.workers, cache=False, project=a.project, name=a.name, exist_ok=True,
              hsv_s=0.7, hsv_v=0.4, degrees=10, scale=0.5, mosaic=1.0, fliplr=0.5,
              close_mosaic=min(15, max(3, a.epochs // 6)), patience=40, plots=True, save_period=10)
    if a.smoke:
        kw.update(epochs=1, fraction=0.02, imgsz=320, cache=False, name="smoke")
    else:
        kw.update(epochs=a.epochs)
    model.train(**kw)


if __name__ == "__main__":  # required on Windows (dataloader worker processes)
    main()






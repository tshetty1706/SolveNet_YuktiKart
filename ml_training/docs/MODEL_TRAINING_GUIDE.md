# Model Training Guide (current; replaces docs 02 and 09)

**Rule:** models are trained **from zero** (random weights). No pretrained weights, no CLIP, no old `.pt`. Datasets are allowed.
**Status:** nothing has been trained. **Do not start training until the user says "start training".** One training at a time.

## 1. Models
| Model | Config (random init) | Input | Purpose |
|---|---|---|---|
| Pothole detector | `yolov8n.yaml`, `pretrained=False` | 640 px | boxes, count, coverage (severity S, closure check) |
| Router classifier | `yolov8n-cls.yaml`, `pretrained=False` | 224 px | picks category: garbage / other / pothole / waterlogging |
Class order of the router is **alphabetical** (garbage, other, pothole, waterlogging). The app must read `model.names`.
Both configs were verified to build on this machine (3.16M and 2.72M parameters).

## 2. Data (verified)
### Pothole detector
- `final_pothole_dataset` 1,744 train / 429 val + `water_potholes_yolo` 513 / 114 = **2,257 train / 543 val**, 1 class. Labels valid, **0 duplicates, 0 leakage**. Config: `pothole.yaml`.
- Thin for training from zero. More pothole data (other authors) would help most. Own photos go to `my_test_photos\` (**test only**).

### Router classifier
| Class | Source | Train | Val | Status |
|---|---|---|---|---|
| pothole | pothole datasets above | 2,257 | 543 | ready |
| garbage | 773 street-scene photos (Shynuaa/Street-garbage MIT + 400 of Akhila trash_detection CC BY 4.0) + Kaggle garbage v2, capped | 3,000 | 750 | ready |
| waterlogging | Roboflow "waterlogging" v2 (CC BY 4.0) | 1,129 (400 sources) | 100 (100 sources) | ready (see findings) |
| other | COCO val2017 street + everyday scenes, taroii "no pothole" roads | 913 | 228 | ready (clean Western photos; add own street photos) |

### Waterlogging dataset findings (folder `data\water_lodging_datasets`)
- 1,414 images, but only **500 unique source photos** (each has 2–3 augmented copies: rotated, flipped, black borders).
- **Leakage in the original split:** 286 of 500 source photos appear in more than one of train/valid/test. **Do not use the original split.**
- Fix (built into `prepare_data.py`): group by source photo, split by source (80/20), val gets one copy per source, train gets all copies of its sources.
- Images with empty label files are **also flooded streets** (positives, not negatives).
- Images are real Indian streets (autos, buses), so the domain is good. Only 500 unique photos is small; adding another waterlogging set would help.
- Credit the dataset (CC BY 4.0): Roboflow Universe, project "waterlogging" by yolo-and-car-accident-detection-xaltb.

### Extra images downloaded (`scripts\fetch_extra_data.py`; re-encoded to clean 640 px JPEG, near-duplicates removed)
| Folder in `data_extra\` | Source | Images | Use / license |
|---|---|---|---|
| `other\coco_street` | COCO val2017 street scenes | 700 | router "other"; mixed Flickr licenses, annotations CC BY 4.0 |
| `other\coco_general` | COCO val2017 everyday scenes | 250 | router "other" |
| `other\hf_no_pothole` | Hugging Face taroii/pothole-detection ("no pothole") | 191 | router "other" + detector negatives; **license not stated** |
| `garbage_street\street_garbage` | Hugging Face Shynuaa/Street-garbage | 566 | router "garbage"; MIT |
| `garbage_street	rash_detection` | Hugging Face Akhila-9849/trash_detection | 400 kept (400 weaker in `_unused`) | router "garbage"; CC BY 4.0 |

Caveats: "other" photos are clean and mostly Western, so the router may learn a "good photo = other" shortcut; add the team's own phone photos of ordinary streets (`data_extra\other\own\`). `trash_detection` is mostly tiny litter on asphalt with rotated copies. Credit all sources on the slides.

## 3. Before you start (checklist)
- [ ] Laptop plugged in, Windows power mode "Best performance", sleep/lid-close disabled.
- [ ] Close heavy apps (browser tabs, IDEs). Check free RAM (aim for > 8 GB).
- [ ] `nvidia-smi` shows the RTX 5060 and ~0 MiB used.
- [ ] `my_test_photos\` has the team's own pothole photos (for honest evaluation).
- [ ] Run the data check: `.\env\Scripts\python.exe -W ignore scripts\check_data.py`

## 4. Commands (PowerShell, from `D:\solvenet_hackathon`; only after the user says go)
```powershell
# --- Detector ---
.\env\Scripts\python.exe scripts\train_pothole.py --smoke                      # ~2 min sanity
.\env\Scripts\python.exe scripts\train_pothole.py --epochs 3 --name timing     # measure seconds/epoch for YOLOv8n
.\env\Scripts\python.exe scripts\train_pothole.py --epochs 200 --workers 4     # real run; resume: add --resume
# --- Router (all 4 classes now have data) ---
.\env\Scripts\python.exe scripts\prepare_data.py --processed D:/solvenet_hackathon/data --out D:/solvenet_hackathon `
   --water-dir D:/solvenet_hackathon/data/water_lodging_datasets `
   --other-dir D:/solvenet_hackathon/data_extra/other/coco_street D:/solvenet_hackathon/data_extra/other/coco_general D:/solvenet_hackathon/data_extra/other/hf_no_pothole `
   --garbage-extra-dir D:/solvenet_hackathon/data_extra/garbage_street/street_garbage D:/solvenet_hackathon/data_extra/garbage_street/trash_detection --dry-run   # check counts first
# then run again without --dry-run, then:
.\env\Scripts\python.exe scripts\train_router.py --smoke
.\env\Scripts\python.exe scripts\train_router.py --epochs 80 --workers 4
# --- Evaluate and export ---
.\env\Scripts\python.exe scripts\evaluate_export.py --weights runs\pothole_scratch\weights\best.pt --data pothole.yaml --photos my_test_photos --onnx
```
Run long jobs in the background; follow `runs\<name>\results.csv`. Run the router **after** the detector finishes (or when RAM and VRAM are clearly free); never two trainings at once.

## 5. Settings and why
- `cache=False`, `workers=4`: on Windows RAM cache + many workers crashed checkpoint saving and left <0.5 GB free (each worker ≈0.7–0.9 GB; validation uses 2× workers).
- Detector augmentation: `hsv_s=0.7, hsv_v=0.4, degrees=10, scale=0.5, mosaic=1.0, fliplr=0.5, close_mosaic=15, patience=40`.
- `batch=16` (raise to 32 if VRAM use stays under ~5 GB; lower to 8 if out of memory). ~3.2 GB VRAM was used with batch 16.
- AMP check: Ultralytics may fetch a tiny `yolo11n.pt` for a speed test (never used as initial weights). If organizers object, add `amp=False`.

## 6. Time (be honest)
- **Measured** with YOLO11n only: ~15–18 s/epoch (2.3k images, 640 px, batch 16), after ~1 min startup.
- **Not measured** for YOLOv8n. Run the 3-epoch timing run, then choose epochs. Rough guess only: ~200 epochs ≈ 1–1.5 h. The router is small and should be much faster.
- Expect from-zero accuracy to be well below a fine-tuned model. Say so on the slides.

## 7. What to report (only hackathon-measured numbers)
- Detector: precision, recall, mAP@50, mAP@50-95 on the val split, **and** detection results on `my_test_photos` (hits, misses, false boxes, counted by eye on ~30 images).
- Router: top-1 accuracy and the confusion matrix (`runs\router_scratch\`). Check pothole vs waterlogging confusion (water-filled potholes look like both).
- Never quote the old project's numbers.

## 8. Hand-off to the app (Emergent)
1. Copy `runs\pothole_scratch\weights\best.pt` → `pothole_best.pt` and `runs\router_scratch\weights\best.pt` → `router_best.pt` (also `.onnx` if exported).
2. App env: `MODEL_PATH`, `ROUTER_MODEL_PATH`, `ROUTER_LABELS=garbage,other,pothole,waterlogging`.
3. Test `/ai/detect` and `/ai/route` with 10 real photos before the demo. Tune `CONF` (0.20 if misses, 0.35 if false boxes).
4. Hand over an **early** `best.pt` as soon as one exists (checkpoints are saved every epoch); replace it later.

## 9. Windows pitfalls
Wildcard deletes (`Remove-Item runs\*`) are blocked: delete explicit paths. Kill training with `taskkill /T /F /PID <pid>` and verify with `Get-Process python`. Scripts need the `if __name__ == "__main__":` guard (present). Never copy `*.npy` / `*.cache` files.

# SolveNet: ML training pipeline (models trained from scratch during the hackathon)

This folder holds how the two AI models in this app were trained, measured and checked. The trained weights used by the app are in the repo's top-level `models/` folder.

| Model | File in `models/` | Task | Architecture |
|---|---|---|---|
| Detector | `pothole_best.pt` | finds and boxes potholes | YOLOv8n (3.2 M parameters) |
| Router | `router_best.pt` (v5) | says which kind of problem a photo shows: garbage, other, pothole, waterlogging | YOLOv8n-cls (1.4 M parameters) |

## Trained from zero
Both models start from random weights (`yolov8n.yaml` / `yolov8n-cls.yaml`, `pretrained=False`). No pretrained, ImageNet, COCO or hosted weights were used. The exact training arguments of each run are in `results/*/args.yaml`, and the per-epoch metrics in `results/*/results.csv`.

## Results (measured on photos the models never trained on)
**Detector** (543 validation photos): precision 0.70 and recall 0.52 at the app's confidence of 0.25; mAP@50 0.595; mAP@50-95 0.296; about 3 ms per photo on a laptop GPU.
**Router v5** (1,881 clean validation photos): 94.5% overall. Per class recall: pothole 97.6%, garbage 93.8%, other 94.2%, waterlogging 83.0%. On dim, noisy, webcam-style copies of the same photos: 91.7%. Held-out people photos correctly called "other": 97%; everyday objects: 88%.
Confusion matrices and training curves are in `results/`. Reproduce with `scripts/model_report.py` (needs the data folders; see the guide).

**Honest limits:** these numbers are on our own validation photos, not on real citizens' phone photos. The detector finds about half of all real potholes. Waterlogging is the weakest router class and is tested on only 100 photos. The models are small and can be wrong on unusual photos, so an admin approves every ticket.

## What is here
- `scripts/`: data preparation, training, evaluation and a terminal runner (`run_models.py`).
- `configs/`: dataset configs (contain local Windows paths; edit before reuse).
- `docs/`: the build brief, training guide, decisions and edge cases, the test checklist, and `PROVENANCE_TIMELINE.md` (what was done before and after the 11:00 start).
- `results/`: per-epoch metrics, training arguments, curves and confusion matrices.

## Data sources (credit and licences)
Annotated Potholes (Chitholian); RDD2020 (Arya et al., Data in Brief, 2021; DOI 10.17632/5ty2wb6gvg); water-filled and dry potholes (Dib, Sirlantzis and Howells, 2023); Kaggle Garbage Classification v2 (sumn2u); Roboflow "waterlogging" v2 (CC BY 4.0); COCO 2017 (annotations CC BY 4.0, images under their Flickr licences); Hugging Face Street-garbage (Shynuaa, MIT); trash_detection (Akhila-9849, CC BY 4.0); pothole-detection (taroii, licence not stated). The datasets themselves are not stored in this repo.

## Run the models on your own photos
```
python scripts/run_models.py <photo or folder> --detector models/pothole_best.pt --router models/router_best.pt
```
(needs `pip install ultralytics`). It prints the router's category with probabilities and the detector's pothole boxes, and saves annotated photos.

## Status note
A second detector trained with extra RDD2020 data was still being evaluated when this folder was added. It replaces the current detector only if it is clearly better on the same validation photos.

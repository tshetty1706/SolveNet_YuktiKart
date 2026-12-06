# Provenance Timeline (what was created, and when) — 2026-12-06

Purpose: an honest record for the organizers about work before and after the 11:00 AM start. Times are from file timestamps and the session log. Nothing here was back-dated or touched to change a timestamp.

## Before 11:00 AM (preparation only; no model was trained for use)
| Time | What | Notes |
|---|---|---|
| Earlier (Notion, old repo) | Team's product design (Notion pages), earlier project in `D:\solve_net\SolveNet` | Pre-existing. **Not used**: no old code, no old weights. |
| ~10:00–10:44 | Planning documents (spec drafts, training notes) written in `D:\solve_net\SolveNet\hackathon_prompts` | Documents only. Later superseded; newer versions written after 11:00. |
| 10:43:59 | Workspace folders created (`D:\solvenet_hackathon`) | Empty structure. |
| 10:44:02 | Pothole datasets copied in (`final_pothole_dataset`, `water_potholes_yolo`) | **Datasets are allowed** by the hackathon rule. |
| 10:44:02 | Four small helper scripts copied in (`train_pothole.py`, `train_router.py`, `prepare_data.py`, `evaluate_export.py`) | Drafts. All four were **changed after 11:00** (YOLOv8 switch at 12:47, source-level split 13:45, close_mosaic 14:56). |
| 10:44:11–~10:50 | Python virtual environment created; PyTorch (CUDA) and Ultralytics installed | Tooling only. |
| ~10:55–11:10 | First smoke/timing tests of the training scripts (1–3 epochs) | **Outputs deleted. None of those weights were kept or used.** |

## After 11:00 AM
| Time | What |
|---|---|
| 11:11 | Garbage dataset copied (allowed); an early training launch was started by mistake and **immediately stopped and wiped** |
| 11:17 | Data cleaning: duplicates and train/val leakage removed (108 pothole images quarantined) |
| 12:47–12:48 | Scripts switched to YOLOv8; old planning docs archived |
| 13:03 | Waterlogging dataset added; leakage found and fixed (split by source photo) |
| 13:44–13:49 | Extra public images downloaded (COCO street scenes, Hugging Face street-garbage sets) |
| 14:36 | Router dataset built (4 classes) |
| 14:43 and later | Final Emergent build brief, training guide, decisions and edge-case report |
| 14:56–15:04 | **First real detector training**: `pothole_30ep` (30 epochs, from zero), weights created 14:57–15:04 |
| 15:19 onward | **Detector training `pothole_200ep`** (200 epochs, from zero), then router `router_60ep` |
| Not started yet | The Emergent app build (starts after this point) |

## Facts that matter for the rules
- **All trained model weights that exist or will be used were created after 14:56.** Earlier test weights were deleted.
- Models start from random weights (`yolov8n.yaml`, `pretrained=False`); no pretrained or old weights were used. The training logs show 0 "Transferred from pretrained" lines and 0 downloads.
- The app (Emergent) is built from scratch after this point; no old code is used.
- Datasets come from public sources and our earlier project data (allowed). Credits: Chitholian Annotated Potholes, RDD2020 (India), Dib et al. 2023 water-filled potholes, Kaggle Garbage Classification v2, Roboflow "waterlogging" v2 (CC BY 4.0), COCO val2017, Hugging Face Shynuaa/Street-garbage (MIT), Akhila-9849/trash_detection (CC BY 4.0), taroii/pothole-detection (license not stated).

## What the organizers may consider "before start"
Preparation work before 11:00 (planning documents, tool installation, copying allowed datasets, drafts of scripts and the earlier project). Whether that is acceptable is the organizers' decision. Disclose it rather than hide it.

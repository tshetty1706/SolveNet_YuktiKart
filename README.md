# SolveNet

Civic-complaint triage for Mumbai, Thane, Kalyan and Dombivli. Citizens report issues with a photo and GPS, the system checks, de-duplicates, routes and ranks them, an officer decides, a field worker fixes, and neighbours verify the repair.
**Independent prototype, not an official BMC service. Demo data only.**

## Stack
React (CRA) + Tailwind + Leaflet frontend, FastAPI backend, MongoDB. All API routes are under `/api`.

## Setup
1. Backend: `cd backend && pip install -r requirements.txt` then `uvicorn server:app --host 0.0.0.0 --port 8001`.
2. Frontend: `cd frontend && yarn install && yarn start` (port 3000).
3. Start MongoDB and set the environment variables below. The first start seeds the demo data automatically.

## Environment variables
`backend/.env`

| Key | Purpose |
|---|---|
| `MONGO_URL`, `DB_NAME` | MongoDB connection and database name |
| `CORS_ORIGINS` | Allowed origins (comma separated) |
| `JWT_SECRET` | Signs login tokens |
| `MODEL_PATH` | Pothole detector weights (`/app/models/pothole_best.pt`) |
| `ROUTER_MODEL_PATH` | Category router weights (`/app/models/router_best.pt`) |
| `ROUTER_LABELS` | Fallback router class order: `garbage,other,pothole,waterlogging` (the model's own class names win when present) |

`frontend/.env`: `REACT_APP_BACKEND_URL` is the public backend URL.
Thresholds (neighbour radius 50-100 m, geofence, blur, voting window, `DEMO_MODE`, `ALLOW_GALLERY_UPLOAD`) live in `backend/config.py`.

## Demo logins (demo mode, phone + password, no OTP)
| Role | Phone | Password |
|---|---|---|
| Citizen (Asha Patil, Kalyan East) | 9100000001 | demo1234 |
| Admin, Roads + Kalyan East | 9200000001 | admin1234 |
| Admin, all wards | 9200000002 | admin1234 |
| Field worker (Rahul M.) | 9300000001 | worker1234 |

The login page lists them in a collapsible "Demo accounts" box.

## Main flows
- **Citizen:** report an issue (live camera, GPS, AI category suggestion), track it by tracking ID, verify nearby issues in the feed and notifications, confirm repairs.
- **Admin:** tabs for New, In Progress, Pending Closure Approval, Escalated and Review; confirm, reject, transfer, assign workers, approve closures; Map (Markers, Heatmap, Corridors) and Insights.
- **Worker:** mobile task list, take a closure photo at the site (50 m geofence), AI auto-check, admin approval, then a 7-day community verification window and a final status.

## Reset the demo
Admin, header, **Reset demo** (demo mode only, asks for confirmation). It deletes everything created after the seed (tickets, reports, uploaded photos, votes, notifications, audit entries, mapping errors, later accounts) and restores the seed data exactly. API: `POST /api/demo/reset` (admin).

## AI models
Two small models trained from scratch (no pretrained or hosted AI): a YOLOv8n pothole detector (`MODEL_PATH`) and a YOLOv8n-cls category router (`ROUTER_MODEL_PATH`). If a weight file is missing or broken, that model falls back to a clearly labelled MOCK AI. `GET /api/ai/model-info` shows what is loaded. See the in-app About page for accuracy, limits, privacy and data credits.

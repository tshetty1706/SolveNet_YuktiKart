# SolveNet – PRD

## Original problem statement
Build SolveNet from EMERGENT_FINAL_BRIEF.md (v3): civic complaint triage layer for BMC (Kalyan/Thane/Mumbai/Dombivli). Build one phase at a time on "Do Phase N". User instruction: read the whole brief, do Phase 0 only, then stop.

## Architecture
FastAPI + MongoDB backend (`/app/backend`: server.py, config.py, auth_service.py, ai_mock.py, seed.py, geo.py), React (CRA) + Tailwind + Leaflet/OSM frontend. JWT phone+password auth behind `AuthService` (OTP-ready, `phoneVerified` always false). Seed is upsert-only (no hard deletes).

## Personas
Citizen (reports/verifies), Admin (department+ward scope or all), Field worker, hackathon judges.

## Implemented (Phase 0, 2026-12)
- Config file with every §5 constant (neighbour radius validated 50–100, OTP_MODE=off)
- All 12 collections + 2dsphere indexes (users.homePin, reports.location, tickets.location, wards.geometry, pois.location)
- Auth: register (ward auto-detect, consent, opt-in), login, rate limits (5 signups/h/IP, 10 fails/h → 15 min lockout), role-guarded routes
- Role shells: Citizen (3 big buttons, bell, profile, placeholders), Admin (5 tabs + Map, Reset demo), Worker (assigned tasks)
- Admin map: 15 seeded tickets, priority-coloured markers, scope-aware (Roads+Kalyan East = 7), MOCK AI popup
- Mock AI: /api/ai/detect, /api/ai/route, /api/ai/model-info (mock:true, deterministic)
- Seed: 4 wards, 20 POIs, 6 workers, 8 citizens (12 tickets within 100 m each), 15 tickets across all brief scenarios
- GET /api/health; POST /api/demo/reset
- Tested: 20/20 backend tests, frontend flows passed (iteration_1)

## Backlog
- P0 (on "Do Phase 1"): citizen report flow, camera, GPS, tracking ID
- P1: text engine, real YOLO loaders, fusion, duplicates, routing, priority engine, admin actions, voting, feed
- P2: worker closure, final status rules, analytics, polish; ON HOLD: WhatsApp/SLA (Ph14), OTP (Ph15)
- Minor: atomic signup rate-limit counter, marker clustering on admin map, About page

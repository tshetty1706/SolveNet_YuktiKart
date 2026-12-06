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

## Phase 1 – Citizen report flow (2026-12)
- Live in-app camera (photo only, gallery hidden), client compression (≤1280×720 JPEG, ≤500 KB), GPS with accuracy + weak-GPS warning, map-pin fallback, demo "Simulate location" (presets + 10/80 m accuracy)
- Mock AI category suggestion (`POST /api/reports/analyze`) with MOCK AI badge + why; editable chips; "Other" requires text
- `POST /api/reports`: blur (Laplacian) → LOW_QUALITY, SHA-256 + DCT pHash → POSSIBLE_REUSED_IMAGE, weak GPS → LOW_LOCATION_CONFIDENCE (flags only, never rejects), 10 reports/hour limit
- Creates report SLV-xxxxx + ticket INC-xxxx (status NEW, priority UNRANKED, simple category→department, ward via geoIntersects), in-app `report_registered` notification, audit entry
- Citizen: success screen with copyable tracking ID, My reports list, notifications page; Admin: read-only ticket lists per tab + grey "Not yet ranked" map markers
- Images stored locally in /app/backend/uploads (original + display copy), served at /api/media; Cloudinary not wired (no env var present)
- Not built (later phases): text engine, real AI, fusion, duplicates, routing/POI, priority engine, admin actions, track page, feed

## Phase 2 – Text engine (2026-12)
- `backend/text_engine.py`: `analyze_text()` rule-based (English/Hindi/Marathi/Hinglish) → categories[], urgency, flags[], matched keywords. Not yet wired into reports (fusion is Phase 4).
- 13 unit tests in `backend/tests/test_text_engine.py` (all pass).

## Phase 3 – AI loaders (2026-12)
- Weights copied to /app/models (SHA-256 verified): pothole_best.pt (YOLOv8n detector), router_best.pt (YOLOv8n-cls). Env: MODEL_PATH, ROUTER_MODEL_PATH, ROUTER_LABELS (fallback only; class names read from model.names).
- `backend/ai_models.py`: ultralytics loaders (CPU), `/api/ai/detect` (boxes, coverage, annotated image URL), `/api/ai/route`, `/api/ai/model-info`; per-model deterministic mock fallback (mock:true) if weights are missing/broken.
- MOCK AI badge now shows only where `mock` is true (seeded tickets stay mock; new reports use real AI).

## Phase 4 – Fusion + evidence + location fixes (2026-12)
- `backend/fusion.py` (+ tests/test_fusion.py): text engine + router/detector fusion → category, consistency (consistent/uncertain/mismatch), REVIEW_REQUIRED (IMAGE_UNCLEAR_NO_TEXT, TEXT_IMAGE_CATEGORY_CONFLICT), plain-English fusionReason stored on report + ticket and shown in result screen and admin cards
- evidenceStatus (OK/FLAGGED/REVIEW_REQUIRED) + evidenceReason shown; captureSource stored (demo_gallery only when ALLOW_GALLERY_UPLOAD)
- Report screen: GPS requested on open (high accuracy, 15 s timeout), home pin never used, pin fallback needs explicit confirm, Location check panel (Nominatim → ward → coords, accuracy wording, mini map with accuracy circle, recheck button), result line "Reported at …"

## Router v2 + Phase 5 – Duplicates, master ticket, merge/split (2026-12)
- Router weights replaced by solvenet_router_v2 (SHA a487126…c058); previous kept as /app/models/router_best_v1.pt; detector untouched; model-info mock:false, classes garbage/other/pothole/waterlogging
- `backend/dedupe.py`: nearest open same-category ticket ≤30 m → child report on that ticket (evidenceReports + duplicateReason); >30–60 m → new ticket with possibleDuplicateOf; else new ticket. pHash not used for matching.
- Admin `POST /api/tickets/{id}/merge` and `/split` (mandatory reason, audit log, nothing deleted; merged tickets get status MERGED + mergedInto and leave lists/map). Ticket cards + map popup show "N reports", duplicate reason, child reports, Merge/Split dialogs.
- Not built: ward/routing logic (Phase 6)

## UI + detail-view pass (2026-12)
- Shared `components/tickets/TicketDetail.jsx` (modal on desktop / full-screen sheet on mobile) used by citizen My reports, Track my issue (/citizen/track) and admin cards; read-only `GET /api/tracking/{reportId}` added for the citizen view
- Compact admin cards with expandable Details (AI/evidence/duplicates/Merge/Split); friendly labels; Inter font + new design tokens (#1D4ED8/#1E3A8A, #F8FAFC, P3 #CA8A04); bottom tab bars for citizen and worker; skeletons/empty/error states
- Real seed photos in /app/seed_images served at /api/seed-images; seeded tickets labelled "Seeded demo values" (MOCK AI badge only when models are missing); landing wording + footer updated

## Phase 6 – GIS ward, nearest place, routing (2026-12)
- `backend/routing.py` + `routing_text.py`: $geoIntersects ward lookup, $near nearest school/hospital/station/market ≤100 m, category→department routing with plain-language wardReason/routingReason; no ward → status OUTSIDE_JURISDICTION (visible to admin_all only via exact ward/department scope filter); placeName "Near {place}, {ward}"
- Admin `POST /api/tickets/{id}/keep-separate` (reason + audit log) clears possibleDuplicateOf; Keep separate button on cards
- Ticket cards + detail view show ward, nearest place, department, routing reason; Simulate-location presets: one inside each ward, near Holy Cross School, near Kalyan Nursing Hospital, outside
- "External agency" exists as a department option constant only (no transfer action yet)

## Phase 8 – Admin actions and audit log (2026-12)
- `backend/admin_actions.py`: POST /tickets/{id}/confirm|reject|request-evidence|transfer|refer-external|assign|reassign (admin-only, scope-enforced; `actions` list on every ticket), GET /workers?ward=&department=, GET /audit?ticketId= (append-only, actorName joined), POST /tracking/{reportId}/evidence (citizen adds photo/text when NEEDS_EVIDENCE -> NEW)
- Transfer needs reason >=5; `mapping_errors` counter flags at 3 (`MAPPING_ERROR_FLAG_COUNT`); worker_assigned notification only reaches workers that have a login (only Rahul M. in the seed)
- UI: AdminActions on cards + Ticket Detail, History list, filters (ward/priority/category), New tab = no worker assigned, safety-forced badge "P1 Critical - safety rule · score N/100" (`priority.safetyForced`)

## Phase 9 — Neighbour verification, notifications, nearby feed, Review tab (Dec 2026)
- backend/neighbours.py: nearby_issue push on NEW tickets (radius NEIGHBOUR_RADIUS_M, opted-in, not reporter, 5/day IST cap); POST /tickets/{id}/vote (idempotent, unique (ticketId,voterId,phase), distance re-check, sets answeredAt, recompute_priority once); GET /feed (2dsphere $geoNear, newest|priority|nearest, category, cursor, page 10; excludes CLOSED_INVALID/MERGED/hidden/flagged; fixed kept 14 days); GET /feed/{id} citizen-safe detail; review flag (>=3 responding, >=50% fake, baseline after dismiss); POST /tickets/{id}/review/dismiss|close-invalid; POST /tickets/{id}/hide-from-feed (admin_actions.py).
- Frontend: FeedPage, FeedCard, VoteButtons, NotificationsPage with vote buttons, TicketDetail mode="feed", ReviewPanel in admin Review tab, new admin actions.
- Seed: Rohan home pin moved, INC-1012 reporter = Vikas, INC-1002 voters fixed; reset re-adds live votes to voteSummary.
- Next: Phase 10 (worker app, closure, closure-phase votes).

## Phase 10 — Field worker app, closure, auto-check, admin approval, broadcast (Dec 2026)
- backend/closure.py: GET /worker/tasks (P1 pinned), GET /worker/tasks/{id}, POST /tickets/{id}/closure (geofence GEOFENCE_M + GPS_MAX_ACCURACY_M server-side, auto-check: detector ≥0.50 / router original class ≥0.60 / blur <30 → FAIL silently, PASS → PENDING_CLOSURE_APPROVAL), GET /tickets/{id}/closure, POST /tickets/{id}/closure/approve (PENDING_VERIFICATION, verifyWindow 7 days, closure_reporter + closure_neighbour notifications) and /closure/reject (note, closure_rejected to worker). Tickets point to current closure via closureId; closures have unique id.
- Vote endpoint now supports phase "closure" (fixed/not_fixed/cannot_verify) only while PENDING_VERIFICATION within window; reporter may vote without radius check; counts in ticket.closureVotes; no priority change.
- Frontend: worker routes /worker, /worker/task/:id, /worker/notifications; ClosureForm (camera, location card, demo presets At site/Far); admin ClosurePanel in Pending Closure tab; feed/notifications closure vote buttons with before/after.
- Seed: w1 has INC-1001 (P1), INC-1012, INC-1008 (pending closure, real before/after photo repaired_road_1.jpg); INC-1011 PENDING_VERIFICATION with cleaned_street_1.jpg.
- Not built (Phase 11): final status decision, fast-forward/finalize buttons.

## Router v5 + Phase 11 – Final status (2026-12)
- Router weights replaced by solvenet_router_v5 (SHA-256 68270a6d…adc4c); previous kept as `router_best_v4.pt`. `/api/ai/model-info`: mock false, classes garbage/other/pothole/waterlogging.
- `backend/finalize.py`: decision table (`decide`), closure vote tally (cannot_verify ignored, reporter vote counted separately), auto-finalizer sweep every 60 s, decision reason stored on ticket (`finalDecision`) + closure, audit `final_status_decided`, reporter notification `final_status`.
- REJECTED: archives the closure votes, sends HIGH PRIORITY `task_retasked` alert, worker sees task again and can resubmit. Admin Escalated actions: Accept closure (VERIFIED_BY_ADMIN), Reopen (reason required, back to IN_PROGRESS + worker alert).
- DEMO_MODE admin buttons (Pending Closure tab, PENDING_VERIFICATION cards): Fast-forward 7 days, Finalize now. VERIFIED_* get `fixedAt` and stay in feed 14 days.
- Verified: decision-table unit run (14 cases) + API e2e. Not run: testing agent/screenshots (per instruction); 4 old Phase-1 tests still error (missing REACT_APP_BACKEND_URL in test env).

## Phase 12 – Analytics (2026-12)
- Admin Map: Markers / Heatmap (leaflet.heat, weight = priority/100, green→yellow→red, open tickets only, possible duplicates excluded) / Corridors (≥3 open same-kind tickets within 250 m → red zone; road damage "Resurfacing recommended", drainage "Drainage overhaul recommended"). Client-side from the scope-filtered `/tickets`; logic in `frontend/src/lib/mapAnalytics.js`.
- Insights tab (`/admin/insights`, `GET /api/analytics/insights`, admin only, scope-aware): charts by category/department/status, open workload per department/worker, escalated + reopened counts, mapping errors with 3-mismatch flag, Closed-Verified vs Closed-Unverified, avg resolution time only with ≥3 reliable timestamps else "not enough data yet".
- Verified via API only (admin_all, scoped admin, citizen 403); no testing agent/screenshots as instructed.

## Phase 13 – Polish (2026-12)
- About page `/about` (footer + menu links), landing hero is an SVG graphic, Demo-mode banner on every shell/page, collapsible demo accounts on login, 48 px touch targets, darker low-contrast text.
- `seed.reset_clean`: true clean reset (wipes post-seed data, uploaded media, later accounts, counters) then restores seed. Verified via API (before/after counts identical). README rewritten.

## UI + wording pass (2026-12)
- Lightweight i18n (`lib/i18n.jsx`, `locales/en|hi|mr.js`, hi/mr machine-translated, flagged for review). Language switcher on landing, login, register, About and the citizen header; choice saved in localStorage. Admin and worker screens stay English.
- Plain wording across citizen screens; 4-step report progress (Photo, Location, Details, Send); next-steps box + "Track my report" after sending; friendly empty states; 16px+ body text.
- Demo banner slimmer and dismissible (per session). Landing simplified. Admin jargon words replaced (Needs a decision, Problem areas). No logic/route changes.

## Deployment fixes (2026-12)
- requirements.txt: no local tags; `--extra-index-url https://download.pytorch.org/whl/cpu` so pip picks CPU torch/torchvision (PyPI aarch64 torch is the 480 MB CUDA build); opencv-python removed (headless only). All 145 pins verified for manylinux aarch64 / cp311.
- Photos: `media_store.py` (Cloudinary if CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET set, else MongoDB `media` collection, served at /api/media/{name}). No local disk.
- ai_models: YOLO_CONFIG_DIR=/tmp, model path falls back to <repo>/models, lazy ultralytics import, startup survives model failure; /api/ai/model-info reports real status + media_storage.

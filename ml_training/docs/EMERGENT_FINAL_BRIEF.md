# SolveNet — Final Build Brief for Emergent AI (v3, all decisions locked)

You are building **SolveNet** for a 24-hour hackathon. This document is the complete specification and overrides anything said before. Read all of it first. Then build **one phase at a time**, only when the user says "Do Phase N". After each phase: stop, summarise what you built (routes, collections, env vars, how to test) and wait. Do not build ahead. If something is ambiguous, ask instead of guessing. Never ask the user to paste secrets in chat; read them from environment variables.

---

## 1. Mission
BMC (Mumbai) already has complaint intake (MyBMC, 1916 helpline). SolveNet is the **triage layer after intake**. It turns citizen reports (photo + GPS + optional text) into **verified, de-duplicated, geo-routed, priority-ranked incidents**. A **human admin decides**, and **citizens verify the fix**. It is not a voting app: neighbour votes are one evidence signal.
Problem statement: *AI BMC Complaint Triage: classify, prioritize and route civic complaints (potholes, drainage, waste, water) from text and images.* Area: Kalyan / Thane / Mumbai.

## 2. Rules for you (the agent)
1. Build only the requested phase. Keep each phase working before the next.
2. **No pretrained or third-party AI.** No hosted vision/LLM APIs, no CLIP, no ImageNet/COCO weights, no model downloads. The team trains two **YOLOv8** models from scratch on its own PC: a **YOLOv8n pothole detector** and a **YOLOv8n-cls router classifier**. Weight files arrive later. Until then use **mocks** that return `"mock": true` and show a visible **MOCK AI** badge. Never silently fake real results.
3. Every automated decision stores a plain-English `*_reason` and the UI shows it.
4. Nothing is dispatched to a worker without an admin pressing **Confirm**.
5. No single signal (GPS, image hash, votes, blur) may auto-reject a report. It only lowers confidence or flags it for a human.
6. Wording: "Ready for Authority Review". Never claim a complaint was submitted to the government.
7. **Append-only audit log** (no update/delete) for every admin action, transfer, closure and status change.
8. Keep code simple. Put **all thresholds and weights in one `config` file** (names given below).
9. Seeded demo mode with a "Reset demo" button.
10. **WhatsApp, SLA and OTP verification are ON HOLD.** Build no WhatsApp (no simulator, no Meta API) and no SLA timers/deadlines/resets unless the user says "Do Phase 14". Use in-app notifications only. Never write UI text that says messages go to WhatsApp.

## 3. Tech stack
- **Frontend:** React + Vite, **Tailwind CSS**, Leaflet + OpenStreetMap (+ `leaflet.heat`), **Recharts**, mobile-first. Camera and location need HTTPS or localhost.
- **Backend:** Python **FastAPI**. Auth: **JWT + Passlib**.
- **Database:** **MongoDB** (the one in your environment). **2dsphere** indexes on report location, POI location, ward geometry, user `homePin`.
- **Images:** **Cloudinary** if `CLOUDINARY_URL` (or cloud name/key/secret vars) is set; else **local server storage** (never block work). Keep the original untouched plus a compressed display copy. Store URL/id, SHA-256 and pHash in MongoDB. Never expose secrets to the frontend.
- **AI service:** FastAPI endpoints in the same backend; OpenCV, Pillow, NumPy, `ultralytics` (loads both models); optional ONNX Runtime for `.onnx`. CPU inference.
- **Authentication (this build):** phone number + password with JWT. **No OTP yet**: real OTP is a later phase (§7.15, Phase 15).
- **Notifications:** `Notifier` interface, one implementation now: `InAppNotifier`.

## 4. Roles (exactly three)
`citizen`, `admin`, `worker`.
- **Admin** has a `scope`: `department` (e.g. Roads) + `ward`, or `scope: "all"` (commissioner view). An admin sees only tickets in their scope. Admin does everything an officer would: confirm, reject, request evidence, transfer, assign worker, approve/reject closures, handle Escalated and Review tabs, analytics, demo controls. There are **no user/ward/worker CRUD screens** (data comes from seeds).

## 5. Config constants (all in one config file)
`NEIGHBOUR_RADIUS_M=100` (allowed range **50–100 m inclusive**; this ONE radius is used for notifications, the feed and voting; a person qualifies when distance from their home pin to the complaint is ≤ this value) · `DUPLICATE_RADIUS_M=30` · `POSSIBLE_DUP_RADIUS_M=60` · `GEOFENCE_M=50` · `GPS_MAX_ACCURACY_M=50` · `BLUR_MIN=30` · `CLOSURE_PERSIST_CONF=0.50` · `CLOSURE_ROUTER_CONF=0.60` · `REVIEW_MIN_VOTES=3` · `REVIEW_FAKE_SHARE=0.50` · `NEIGHBOUR_MIN_VOTES_NO_REPORTER=2` · `VERIFY_WINDOW_DAYS=7` · `NOTIF_PER_USER_PER_DAY=5` · `HOME_CHANGE_COOLDOWN_DAYS=30` · `REPORTS_PER_USER_PER_HOUR=10` · `SAFETY_S_MIN=25` · `SAFETY_R_MIN=18` · `ALLOW_GALLERY_UPLOAD=false` · `DEMO_MODE=true` (enables Simulate-location and demo buttons) · `CONF=0.25` · `IOU=0.45` · `IMGSZ=640` · `ROUTER_IMGSZ=224` · `FEED_PAGE_SIZE=10` · `OTP_MODE=off` (only `off` is built now; see §7.15).

## 6. Screens
### Citizen (phone-first)
- **Register:** name, phone, password, **home pin on a map** (auto-detects ward), consent text: "Your exact location is never shown to other citizens. It is used only to ask you to verify issues near your home." Toggle "Help verify nearby issues" (`optedInForNearby`). **No OTP in this build** (§7.15). Password at least 8 characters.
- **Profile → Manage home locality:** shows the area name (reverse-geocode via OpenStreetMap Nominatim, with fallback to the ward name; never block on it) and ward, "Change home locality" button; allowed once per `HOME_CHANGE_COOLDOWN_DAYS`. After a change, new notifications use the new pin; votes already cast stay.
- **Home:** three big buttons (*Report an issue*, *Track my issue*, *Nearby feed*), my reports list, notification bell with unread count.
- **Report:** **live in-app camera (getUserMedia), photo only**, no gallery (file input hidden unless `ALLOW_GALLERY_UPLOAD`). **Report location rules:** request the device location when the report screen opens (`navigator.geolocation.getCurrentPosition`, high accuracy, a timeout, `maximumAge: 0`) and show the accuracy and the source label ("GPS", "Map pin" or "Simulated (demo)"). **NEVER silently use the citizen's registered home pin as the report location.** If GPS is denied, times out or is unavailable, show the map-pin fallback and require the user to move and confirm the pin before submitting. Store `locationSource` ("gps"|"pin"|"simulated") on the report. Warn if accuracy > `GPS_MAX_ACCURACY_M` and mark the report low location confidence; this is only a flag, never a rejection. Geolocation needs HTTPS and does not work inside an embedded preview frame, so test in a full browser tab or on a phone. AI category suggestion pre-selected, editable; "Other" shows a text box; sub-labels are cosmetic only. Optional description. Client-side compress to about 720p / 500 KB. Skeleton loader "Analyzing photo and scanning location…". In demo mode a **Simulate location** switch overrides GPS.
- **Location check panel (on the report screen, shown as soon as the photo is taken and again before Submit):** a card that says **"You are currently at: {place name}"** (reverse-geocode the coordinates with OpenStreetMap Nominatim; if that fails, fall back to the ward name, then to plain coordinates; never block on it), the **GPS accuracy** ("GPS accuracy about {N} m") with a small map showing the pin and the accuracy circle, and the source label (GPS / Map pin / Simulated). Accuracy bands and wording: up to 20 m "Good GPS signal"; 21 to 50 m "Fair GPS signal"; above 50 m reuse the existing warning "GPS signal is weak (about {N} m). Move to open sky for a better fix. You can still send; the report will be marked low location confidence." Add a **"Check my location again"** button that re-requests the device location and refreshes the card. The panel updates whenever the location changes (including the Simulate switch).
- **After submit:** tracking ID (copyable) and "Updates will appear under Notifications in this app." The result screen also shows **"Reported at {place name} · GPS accuracy about {N} m · source {GPS/Map pin/Simulated}"** so the citizen can see where the report was filed.
- **Track:** enter ID → status timeline, photos, AI reasons, priority breakdown in plain words, "N others reported this".
- **Nearby feed:** a vertically scrolling feed of cards, laid out like an Instagram/LinkedIn feed (photo on top, details below, action buttons under the card) but with **none of their social features** (no likes, comments, shares or profiles; see §7.14). Tabs: *Newest · Priority · Nearest*; category filter chips; pull-to-refresh; infinite scroll. Eligible items show the vote buttons right on the card. This page replaces the old "Nearby issues" list.

### Admin
- **Tabs:** `New/Unassigned` · `In Progress` · `Pending Closure Approval` · `Escalated` · `Review`. Filters: ward, priority, category.
- **Ticket card:** ID, thumbnail, location text ("Near Holy Cross School, Kalyan East"), priority badge ("Critical Priority 92/100"), expandable **priority breakdown** (S, R, C with points and reason).
- **Detail:** all evidence photos (`evidenceReports`), map, every `*_reason`, flags (possible duplicate, flagged for review, low quality, reused image). **Actions:** Confirm · Reject (reason; → CLOSED_INVALID) · Request more evidence · Transfer department (dropdown + reason ≥5 chars) · Refer to external agency · Assign worker (dropdown of workers in that ward with workload "Rahul M. (2 active tasks)") · Reassign worker · Merge / Split duplicates · Hide from feed / Show in feed.
- **Pending Closure Approval tab:** original vs closure photo side by side, both GPS points; **Approve / Reject (note)**.
- **Escalated tab:** DISPUTED, REJECTED, INCONCLUSIVE tickets. Actions: *Accept closure* (→ VERIFIED_BY_ADMIN) or *Reopen* (→ IN_PROGRESS with worker alert).
- **Review tab:** tickets flagged by neighbour votes (see §7.9). Actions: **Dismiss dispute & retain priority** or **Close as invalid** (reason required).
- **Analytics:** priority heatmap, counts by category/department/status, department workload, reopened cases, mapping errors, Closed-Verified vs Closed-Unverified.

### Field Worker
- Only assigned tickets, sorted by priority (critical pinned with a red indicator). Card: ticket ID + category, location + distance, **Navigate** button (Google Maps link to the exact pin), original photo thumbnail, required action.
- **Closure:** live in-app camera only (no gallery); optional notes; submit is **blocked** if the phone is farther than `GEOFENCE_M` from the issue ("You must be at the issue site to submit closure.") or GPS accuracy is worse than `GPS_MAX_ACCURACY_M` ("GPS signal too weak, move to open sky."). Demo mode: **Simulate location** switch with presets *At the issue site* / *Far from the site*.

## 7. Business logic (implement exactly)

### 7.1 Text engine (rules, no LLM)
Input English/Hindi/Marathi/Hinglish → `categories[]` (multi-label), `urgency` (CRITICAL: accident, injury, dangerous, live wire, open manhole, pipe burst, burst pipe, gushing; HIGH: severe, urgent; else MEDIUM/LOW), `flags[]` (school, hospital, highway, monsoon), matched keywords. Keywords include: pothole, khadda, gaddha, road, crater; kachra, garbage, waste, dump; paani, water leak, pipe burst, leakage; drain, gutter, naala, sewage, manhole, overflow, waterlogging, flooding.

### 7.2 AI (two YOLOv8 models, trained from scratch by the team)
- **Detector (YOLOv8n):** boxes, confidence, `count`, `coverage_fraction` (sum of box areas ÷ image area, max 1).
- **Router (YOLOv8n-cls):** label ∈ {garbage, other, pothole, waterlogging} + confidence + probabilities. Mapping: pothole→ROAD_DAMAGE, garbage→SOLID_WASTE, waterlogging→DRAINAGE, other→OTHER. Water leakage, street light, tree etc. come from **text only**, flagged "text-based, needs admin confirmation".
- **AI failure never blocks intake:** if a model errors or is missing and mocks are off, accept the report with the user's/text category, set `evidenceStatus: AI_UNAVAILABLE`, and flag it for the admin. Never invent results.

### 7.3 Fusion (text + image)
- Text specific and image agrees (confidence ≥0.6) → "Full Agreement".
- Text specific but image disagrees or is weak → use the citizen's category.
- Text vague or none → use the image result. Router says "other" with confidence <0.6 and no text → **REVIEW_REQUIRED**.
- Text says a non-road category but the detector finds ≥2 potholes at ≥0.85 → **REVIEW_REQUIRED**, reason `TEXT_IMAGE_CATEGORY_CONFLICT`.
Output consistency: consistent / uncertain / mismatch. Always store `fusionReason`.

### 7.4 Evidence quality (weights, never rejection)
Blur = variance of Laplacian (< `BLUR_MIN` → LOW_QUALITY, ask the user to retake but still accept). SHA-256 and 64-bit DCT pHash; Hamming ≤3 vs an earlier report → POSSIBLE_REUSED_IMAGE (flag only). GPS accuracy worse than `GPS_MAX_ACCURACY_M` → low location confidence. Reports per user per hour above `REPORTS_PER_USER_PER_HOUR` → polite rate-limit message.

### 7.5 Duplicate rule (simple; no weighted score)
Look for an **open** ticket (not VERIFIED_*, CLOSED_INVALID) with the **same primary category**:
- distance ≤ `DUPLICATE_RADIUS_M` (30 m) → add the report to that ticket's `evidenceReports` (child). Reason e.g. "Same category, 12 m from INC-1042, ticket open".
- 30 m < distance ≤ `POSSIBLE_DUP_RADIUS_M` (60 m) → create a **new** ticket marked `possibleDuplicateOf` for the admin to merge or keep separate.
- otherwise → new ticket. Never delete reports. Admin can merge or split. pHash is used only for the reuse flag, not for matching.

### 7.6 GIS and routing
`$geoIntersects` for the ward polygon (none → "outside jurisdiction / manual selection" for the admin). Nearest POI within 100 m via `$near`. Departments: ROAD_DAMAGE→Roads & Traffic; WATER_LEAKAGE→Water Supply (Hydraulic); DRAINAGE→Drainage & Stormwater; SOLID_WASTE→Solid Waste & Sanitation; OTHER→General Maintenance; plus "External agency". Ticket appears in the queue of the admin whose scope matches department + ward. Store `routingReason`, `wardReason`.

### 7.7 Priority P = S + R + C (out of 100; one number per ticket, used by the heatmap)
- **S (0–40) severity:** `raw = count_pts + coverage_pts + urgency_pts` with count_pts = 8 (1 pothole), 16 (2–4), 24 (≥5); coverage_pts = 6 (6% to <15%), 10 (≥15%; higher tier only); urgency_pts = 6 (CRITICAL), 3 (HIGH). `S = min(40, raw) × (0.8 + 0.2 × max_confidence)`. Garbage/waterlogging: `S = min(40, 12 + 10 × router_confidence + urgency_pts)`. Other/text-only: `S = 10 + urgency_pts`.
- **R (0–30) proximity (POI):** school or hospital ≤50 m = 30; ≤100 m = 18; station/market/junction ≤100 m = 12; else 0.
- **C (0–30) community:** `min(30, 3·extra_reports + 2·(confirms − fakes))`, never below 0.
- **Levels:** P1 ≥80 · P2 60–79 · P3 35–59 · P4 <35.
- **Safety rule (forces P1, shown with its reason):** (a) `S ≥ SAFETY_S_MIN` (25) and `R ≥ SAFETY_R_MIN` (18); or (b) text urgency CRITICAL and `R ≥ SAFETY_R_MIN` (covers text-only categories such as a pipe burst, whose S is low because no model sees it); or (c) emergency keywords (open manhole, live wire, structural collapse) anywhere. Reason text e.g. "Critical hazard within 100 m of a hospital". The S scale is conservative; the team may tune the config constants after seeing real detections.
- Compute once per ticket; recompute when reports or votes change. Store `priority {S,R,C,total,level,safetyRule,breakdown[],reason}`. Show days-open as information only (no points). Many votes on a trivial issue must never outrank a critical issue with few votes.
- **Heatmap:** every open ticket is one point with weight `total/100`; gradient green→yellow→red. Duplicates do not add points (they raise C). Closed tickets are removed.

### 7.8 Neighbour verification of a new report
After a ticket is accepted, find opted-in citizens (not the reporter) whose `homePin` is within `NEIGHBOUR_RADIUS_M` (inclusive, 50–100 m) of the **complaint location** (`$near`). The same people also see the issue in their feed (§7.14). Create an in-app notification with **only** the photo thumbnail, a short place name, the distance ("about 45 m from your home pin") and 3 buttons: *Confirm issue exists / Not present – fake / Cannot verify*. **One vote per user per ticket per phase, whichever place it is cast from (feed card, notification, or later WhatsApp); votes are final (no editing).** The server re-checks the distance at vote time and rejects votes from outside the radius; the reporter cannot vote. "Cannot verify" counts for nothing. Cap `NOTIF_PER_USER_PER_DAY`. Votes feed **C only** and never auto-reject.

### 7.9 Review tab (neighbours say "fake")
Responding votes = confirms + fakes (ignore "cannot verify"). If responding ≥ `REVIEW_MIN_VOTES` **and** fakes ÷ responding ≥ `REVIEW_FAKE_SHARE`, set `flaggedForReview = true`. The ticket stays active and keeps its priority (a flagged P1 stays visible), and appears in the **Review** tab with: original photo + GPS, the vote breakdown, and objective facts ("AI severity: Critical · 15 m from hospital"). Admin chooses **Dismiss dispute & retain priority** (flag cleared, not re-flagged by old votes) or **Close as invalid** (CLOSED_INVALID, reason required). **Record the decision on the ticket and audit log only. Do not keep any per-person "false reporter" score.**

### 7.10 Admin actions
Confirm → CONFIRMED. Reject → CLOSED_INVALID (reason required; reporter notified). Request more evidence → NEEDS_EVIDENCE + in-app notification to the reporter. The reporter adds one more photo/text on the Track page; it joins `evidenceReports` and the status returns to NEW. Transfer: new department + reason (≥5 chars), ownership changes, audit entry, mapping-error counter +1; flag at 3 identical mismatches. Assign worker → IN_PROGRESS + in-app notification to the worker. **No SLA fields, timers or resets** (on hold).

### 7.11 Field closure
1. Worker captures a live photo + GPS + timestamp; client and server both enforce `GEOFENCE_M` and `GPS_MAX_ACCURACY_M`.
2. **Auto-check:** FAIL (returns silently to the worker with the reason, no citizen notified) if: potholes tickets: detector still finds a pothole ≥ `CLOSURE_PERSIST_CONF`; garbage/waterlogging tickets: router still gives the original class ≥ `CLOSURE_ROUTER_CONF`; image blur < `BLUR_MIN` ("retake a sharper photo"). Other categories: no auto-check.
3. PASS → PENDING_CLOSURE_APPROVAL (admin tab). **Admin Approve** → status PENDING_VERIFICATION, `VERIFY_WINDOW_DAYS` window starts, in-app notifications to the reporter ("Yes, issue is fixed / No, still not fixed / Cannot verify") and to neighbours ("Confirm fix / Issue still persists / Cannot verify") with the closure photo. **Admin Reject** → back to the worker with a note.
4. Demo buttons: **Fast-forward 7 days** and "Finalize now".

### 7.12 Final status (when the window ends)
Count neighbour votes excluding "cannot verify". *Fixed-majority* = fixed > not_fixed; *Not-fixed-majority* = not_fixed > fixed; *split* = equal and >0; *none* = 0.
| Reporter | Neighbours | Result |
|---|---|---|
| Fixed | Fixed-majority | VERIFIED_CLOSED |
| Fixed | none | VERIFIED_BY_REPORTER |
| Fixed | Not-fixed-majority or split | DISPUTED → Escalated |
| Not fixed | Not-fixed-majority or none | REJECTED → Escalated, high alert, worker re-tasked |
| Not fixed | Fixed-majority or split | DISPUTED → Escalated |
| No response | Fixed-majority with ≥ `NEIGHBOUR_MIN_VOTES_NO_REPORTER` votes | VERIFIED_BY_NEIGHBOURS |
| No response | Not-fixed-majority | REJECTED → Escalated |
| No response | none, split, or too few votes | INCONCLUSIVE → Escalated |
Store a decision reason + audit entry. Escalated actions: Accept closure (VERIFIED_BY_ADMIN) or Reopen. Citizen feedback is never used to score workers.

### 7.13 Status values
NEW (citizens see it as "Pending Community Verification"), NEEDS_EVIDENCE, CONFIRMED, IN_PROGRESS, PENDING_CLOSURE_APPROVAL, PENDING_VERIFICATION, VERIFIED_CLOSED, VERIFIED_BY_REPORTER, VERIFIED_BY_NEIGHBOURS, VERIFIED_BY_ADMIN, DISPUTED, REJECTED, INCONCLUSIVE, CLOSED_INVALID.

### 7.14 Nearby feed (card feed layout, read-mostly, NOT a social network)
Goal: citizens see what is happening around them, build trust ("my neighbourhood is being fixed") and verify issues quickly.
- **Who sees what:** the feed uses the citizen's `homePin`. Include tickets whose location is within `NEIGHBOUR_RADIUS_M` of the home pin (default 100 m, inclusive; the feed and the neighbour radius are the same thing) and whose status is not `CLOSED_INVALID`, not `hiddenFromFeed`, and (by default) not `flaggedForReview`. Fixed tickets (VERIFIED_*) stay in the feed for 14 days as "Fixed" posts.
- **Card layout (top to bottom):** photo (swipe for more `evidenceReports` photos) · category chip + priority badge (P1 red … P4 green) · place name ("Near Holy Cross School, Kalyan East") · "about 45 m from your home pin" (distance rounded to the nearest 10 m) · time ago · status chip (citizen label, e.g. "Pending Community Verification", "In progress", "Fixed ✔ verified by neighbours") · one-line AI summary with the `*_reason` ("2 potholes detected, school 15 m away") · "N others reported this" · mini progress line (Reported → Confirmed → In progress → Fixed).
- **Actions on the card:** every card in the feed is within the neighbour radius, so the viewer can vote on it. Show *Confirm issue exists / Not present – fake / Cannot verify* (report phase) or *Fixed / Still not fixed / Cannot verify* (closure phase, during the 7-day window), **unless** the viewer is the reporter (show a "Your report" badge and no buttons) or has already voted (show "You confirmed ✔" / "You said not present" etc. instead of buttons). There is no "view only" band. A tap opens the detail page (map, timeline, before/after photos).
- **Fixed posts:** show before/after side by side with the badge "Verified fixed".
- **No public social features:** no comments, no likes, no sharing, no public profiles, no reporter names. The reporter appears only as "A neighbour". This avoids moderation work and protects privacy.
- **Sorting:** *Newest* (createdAt desc), *Priority* (priority.total desc, then newest), *Nearest* (distance asc). Cursor-based pagination, `FEED_PAGE_SIZE` items per page. Use a 2dsphere query on ticket location; never load all tickets.
- **Privacy:** never expose any user's `homePin`, phone, or exact reporter identity. Distances are relative to the viewer only. Photos may show people or number plates: show a notice in the report screen ("Avoid capturing faces and number plates") and let admins use **Hide from feed**.
- **Edge cases:** no home pin → friendly prompt "Set your home locality to see nearby issues" with a button; empty feed → "No issues near your home. Nice!" state (the radius is a config value between 50 and 100 m); ticket becomes invalid or hidden → disappears on next refresh; viewer moves home pin → feed recalculates; slow network → skeleton cards; a flagged P1 ticket stays visible to the admin only.
- Feed items never change priority by themselves; votes still feed **C** only (§7.8).
- **Feed, notifications and (later) WhatsApp are three views of the same item.** See §10 for how actions stay in sync.

### 7.15 Phone / email OTP (ON HOLD, later phase)
- **Not built in this version.** Sign-up and login use phone number + password only. Do not build any OTP, SMS, email-code, Twilio, Firebase or WhatsApp-OTP code unless the user says "Do Phase 15".
- **Keep the door open:** put authentication behind a small `AuthService` so an `OtpProvider` can be added later without changing the rest of the app. Keep a boolean `users.phoneVerified` (always `false` for now).
- **Mitigations that ARE built (because accounts are unverified):** one account per phone number; password minimum 8 characters, stored hashed; rate-limit sign-ups (5 per hour per IP) and logins (10 failed attempts per hour per account, then a short lockout); the existing report limit (`REPORTS_PER_USER_PER_HOUR`); neighbour votes only count from users whose home pin is within `NEIGHBOUR_RADIUS_M` and are re-checked at vote time; votes feed C only and never auto-reject; admins can see sign-up time and vote patterns on a ticket.
- **Known limit (say it on the About page):** without OTP a person can create several accounts with different phone numbers. Verified phone/email is planned for a later phase.

## 8. Data model (MongoDB)
- `users`: id, name, role, phone (unique), passwordHash, adminScope {department, ward | "all"}?, ward?, homePin (Point)?, homeWard?, homeChangedAt?, optedInForNearby, phoneVerified.
- `reports`: id (`SLV-xxxxx`), userId, ticketId, createdAt, capturedAt, mediaUrl, mediaHash, pHash, blurScore, captureSource ("in_app_camera"|"demo_gallery"), location (Point), locationAccuracyM, locationSource ("gps"|"pin"|"simulated"), text, aiResult {detector, router, count, coverage, mock}, textResult {categories[], urgency, flags[]}, fusionReason, evidenceStatus, evidenceReason.
- `tickets`: id (`INC-xxxx`), categories[], primaryCategory, department, ward, location, reportIds[], **evidenceReports[]** {reportId, userId, photoUrl, text, timestamp}, status, priority {…}, possibleDuplicateOf?, flaggedForReview, hiddenFromFeed, reviewDecision?, assignedWorkerId, severityReason, duplicateReason, routingReason, wardReason, createdAt, updatedAt. (No SLA fields.)
- `wards` (name, geometry), `pois` (name, type, location), `workers` (id, name, ward, department, activeTasks).
- `votes`: ticketId, voterId, phase ("report"|"closure"), value, channel ("feed"|"notification"|"whatsapp"), distanceM, createdAt; unique (ticketId, voterId, phase).
- `closures`: ticketId, workerId, photoUrl, gps, timestamp, autoCheck {gpsDistanceM, defectPersists, blurScore, result, reason}, adminDecision, windowStart, windowEnd, finalStatus, finalReason.
- `notifications`: userId, ticketId, kind, channel ("in_app"), payload, createdAt, readAt, answeredAt.
- `auth_attempts` (rate limiting and lockout only): key (ip or phone), kind ("signup"|"login"), count, lockedUntil?, lastAttemptAt.
- `audit_log` (append-only): actor, role, action, ticketId, oldValue, newValue, reason, ts. `mapping_errors`: originalCategory, originalDepartment, correctDepartment, reason, count.

## 9. API (REST/JSON; JWT except health/login/register)
`POST /auth/register` · `POST /auth/login` · `GET /health` · `GET/PATCH /me` (profile, home pin change with cooldown) · `POST /reports` (multipart) · `GET /reports/{id}` · `GET /track/{reportId}` · `GET /tickets` (filters, scope-aware) · `GET /tickets/{id}` · `POST /tickets/{id}/confirm|reject|request-evidence|transfer|assign|reassign|refer-external|merge|split` · `POST /tickets/{id}/review/dismiss|close-invalid` · `GET /workers?ward=` · `POST /tickets/{id}/closure` (worker) · `POST /tickets/{id}/closure/approve|reject` (admin) · `POST /tickets/{id}/escalated/accept|reopen` · `POST /tickets/{id}/vote` (body: phase, value, channel; idempotent: a second vote from any channel returns "already voted" and the existing vote) · `GET /feed` (params: `sort=newest|priority|nearest`, `category`, `cursor`; uses the user's home pin) · `GET /nearby` (alias of `/feed?eligible=true`) · `GET /notifications` · `POST /notifications/{id}/read` · `GET /analytics/*` · `GET /audit?ticketId=` · AI: `POST /ai/detect`, `POST /ai/route`, `GET /ai/model-info` · demo: `POST /demo/reset`, `POST /demo/fast-forward-days`, `POST /demo/finalize-now`.

## 10. Notifications (in-app only)
Kinds: `report_registered`, `nearby_issue`, `needs_evidence`, `worker_assigned`, `closure_reporter`, `closure_neighbour`, `closure_rejected`. Bell with unread count + notifications page with action buttons. Texts:
**One action, many views (feed = notification = later WhatsApp):** a notification and a feed card for the same ticket and phase are two views of the same item. A vote is stored once per (ticket, voter, phase) with the `channel` it came from. When it is cast anywhere: (1) set `answeredAt` on the voter's matching notifications, (2) the feed card shows the voter's answer instead of buttons, (3) any other channel that tries to vote again gets "already voted" (no error, no second vote), (4) the new vote changes C and the priority exactly once. The `NOTIF_PER_USER_PER_DAY` cap limits only pushed notifications, never what the feed shows. When WhatsApp is added (Phase 14), button replies must call the same vote endpoint with `channel=whatsapp`.
- report_registered: "Issue registered. ID {id}. Location {place}. Category {cat}. Status: Pending Community Verification."
- nearby_issue: "Civic issue reported about {m} m from your home pin ({place}). [photo] Confirm issue exists / Not present – fake / Cannot verify."
- closure_reporter: "Your issue was marked resolved. [closure photo] Please confirm within 7 days: Yes, fixed / No, still not fixed / Cannot verify. No action = auto-process after 7 days."
- closure_neighbour: "Community verification: [original vs closure photo] Confirm fix / Issue still persists / Cannot verify. Voting closes in 7 days."

## 11. AI contract and model loading
Env vars: `MODEL_PATH` (detector `.pt`/`.onnx`), `ROUTER_MODEL_PATH` (router `.pt`/`.onnx`), `ROUTER_LABELS=garbage,other,pothole,waterlogging`.
- `.pt` files: load with `ultralytics.YOLO(path)`; for the router **read class names from `model.names`**. `ROUTER_LABELS` is only a fallback for `.onnx` (alphabetical, as trained). Verify against `model.names` when real weights arrive.
- `POST /ai/detect` (image) → `{ "detections":[{"bbox":[x1,y1,x2,y2],"confidence":0.0}], "count":0, "max_confidence":0.0, "coverage_fraction":0.0, "annotated_image_url":"", "latency_ms":0, "mock":false }`
- `POST /ai/route` (image) → `{ "label":"pothole", "confidence":0.0, "probs":{"garbage":0.0,"other":0.0,"pothole":0.0,"waterlogging":0.0}, "mock":false }`
- `GET /ai/model-info` → loaded files, device, class names, `mock` flags.
- Missing weights → **deterministic mock** with `"mock": true` and the MOCK AI badge. Weights are copied into `/app/models` by the user. **Do not train, download or substitute weights.**

## 12. Seed / demo data
4 ward polygons (Kalyan East, Kalyan West, Thane, Dombivli); 20 POIs (schools, hospitals, stations, markets) around Kalyan/Thane; 6 workers; **logins:** citizen, admin (Roads + Kalyan East), admin_all, worker. **8 demo citizens with `homePin` within 100 m of at least 4 seeded tickets (some within 50 m)** (so neighbour voting visibly works). 15 tickets at varied statuses/priorities (use sample photos the user places in `/app/seed_images`; until then use plain placeholders and mock detections) including: pothole near a school → P1; a pipe-burst case (text-only, urgency CRITICAL) near a hospital with 2 votes → P1 via the safety rule (b); a pothole cluster near a school (5 potholes, coverage ≥15%) → P1 via rule (a); trivial issue with 50 confirms → P3/P4; REVIEW_REQUIRED conflict; a ticket in the Review tab; a DISPUTED closure; one in Pending Closure Approval. Demo buttons: **Load demo data · Reset demo · Fast-forward 7 days · Finalize now · Simulate location.** First screen: 3-step explainer. **For the feed:** make sure each demo citizen has at least 6 seeded tickets within `NEIGHBOUR_RADIUS_M` (100 m): about 3 within 50 m and about 3 between 50 and 100 m (so the radius can also be demonstrated at 50), including 2 already fixed tickets with before/after photos and 1 ticket created by that same citizen.

## 13. Design
Civic blue and white, large touch targets, status chips, priority badges (P1 red, P2 orange, P3 yellow, P4 green), readable outdoors. Always show the "why" next to any AI output.

## 14. Build phases (do ONLY when told "Do Phase N")
| Phase | Build | Done when |
|---|---|---|
| **0** | Skeleton, collections + indexes, JWT auth with 3 roles, shells + navigation, config file, seed data (§12), map page with seeded tickets, mock AI endpoints + MOCK AI badge | Three role shells load; map shows 15 tickets; `/ai/detect` and `/ai/route` return mocks |
| **1** | Citizen register (phone + password, no OTP, home pin) + profile; report flow (live camera, GPS, simulate location, compress, category suggestion, submit, tracking ID, notification) | Submit returns an ID and the ticket reaches the admin list |
| **2** | Text engine (§7.1) + 12 unit tests incl. Hinglish | Tests pass |
| **3** | AI loaders for two YOLOv8 models (§11); real weights if present else mock | With weights: boxes drawn on a photo and `/ai/route` returns a label |
| **4** | Fusion + evidence quality (§7.3–7.4) | Conflict case becomes REVIEW_REQUIRED |
| **5** | Duplicate rule + master ticket (§7.5), merge/split | Same pothole twice within 30 m → one ticket, 2 reports |
| **6** | GIS ward + POI + routing (§7.6) | Ticket shows ward, nearest school, department |
| **7** | Priority P=S+R+C, safety rule, breakdown (§7.7) | School pothole ≥80; hospital case with 2 votes = P1; trivial + 50 votes = P3/P4 |
| **8** | Admin dashboard: tabs, actions, assign worker, transfer, audit log | All tab transitions work and are audited |
| **9** | Neighbour verification, notifications page, **Nearby feed** (§7.14), Review tab (§7.8–7.9) | Votes change C; the feed shows issues within the neighbour radius; a vote cast in the feed or in the notification counts once and shows as answered in both; 3 votes ≥50% fake flags the ticket |
| **10** | Worker app, geofence, auto-check, admin approval, in-app broadcast, fast-forward (§7.11) | Far-away submit is blocked; FAIL returns silently; PASS reaches the admin tab |
| **11** | Final status table (§7.12), Escalated actions | Each table row reproduces in a test |
| **12** | Analytics: priority heatmap, Recharts panels, corridor flag (≥3 tickets within 250 m) | Heatmap colours by priority |
| **13** | Tracking page + polish: skeletons, empty states, demo buttons, About page, README | Full demo runs end to end on a phone |
| **14 — ON HOLD** | Optional WhatsApp via Meta Cloud API behind `Notifier`; optional SLA. **Do not start unless the user says "Do Phase 14".** Read `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN` from env | — |
| **15 — ON HOLD** | Real OTP verification (provider to be chosen by the user: email SMTP, Firebase phone, or an SMS service) behind the `AuthService`. **Do not start unless the user says "Do Phase 15".** Secrets only from env vars | — |

## 15. Do NOT build
CCTV, any OTP/SMS code (until Phase 15), comments/likes/sharing/public profiles in the feed, citizen reputation scores or per-person false-reporter logs, "AI-generated image detection", referral rewards, voice input, video capture, contractor analytics, user/ward/worker CRUD screens, WhatsApp, SLA timers, any pretrained or hosted AI.

## 16. Honesty notes (About page)
GPS, EXIF and image hashes can be spoofed or stripped, so they only adjust confidence. AI can estimate evidence quality and find duplicates, not prove truth; a human decides. Priority weights are proposed starting values, not validated BMC standards. Accounts are not OTP-verified in this prototype (planned for a later phase). Demo data only; not validated with real citizens or officers. Models are small and trained from scratch in 24 hours, so accuracy is limited.

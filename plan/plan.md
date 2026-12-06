# SolveNet — Phase 0 Foundation (Civic Complaint Triage, Mumbai / Thane / Kalyan)

SolveNet is the triage layer after complaint intake: citizen reports become verified, de-duplicated, geo-routed and priority-ranked incidents, with a human admin deciding and citizens verifying fixes.
This build covers only the foundation: logins for three roles, role shells, demo data, an admin map of tickets, and clearly labelled mock AI.

## Who it's for
- **Citizens** in Kalyan, Thane, Mumbai and Dombivli who report and verify nearby civic issues.
- **Admins** (BMC officers, department/ward-scoped or a commissioner-wide view) who review and decide on tickets.
- **Field workers** who fix assigned issues.
- **Hackathon judges and the team**, who need a demo that works from seeded data.

## Core features and experience (Phase 0 only)
- **Sign-up and login:** phone number + password (minimum 8 characters, stored hashed). No Google, no email login, no OTP. Roles: citizen, admin, worker. Sign-up is rate-limited (5/hour per IP). Logins lock out briefly after 10 failed attempts/hour per account. One account per phone number. Citizen sign-up includes name, phone, password, home pin on a map (ward auto-detected), the privacy consent text, and the "Help verify nearby issues" toggle.
- **Three role shells with navigation:** Citizen (Home with three big buttons: Report an issue, Track my issue, Nearby feed; plus profile and notification bell), Admin (tab bar: New/Unassigned, In Progress, Pending Closure Approval, Escalated, Review; plus Map), Worker (assigned-tasks list). Feature screens behind these are placeholders, labelled as coming in later phases.
- **Admin map page (admin only):** OpenStreetMap map showing all 15 seeded tickets as markers coloured by priority (P1 red, P2 orange, P3 yellow, P4 green). Tapping a marker shows ID, category, status and priority. Admins see only tickets in their scope (Roads + Kalyan East admin sees that slice; the commissioner admin sees all 15).
- **Mock AI:** `/ai/detect`, `/ai/route` and `/ai/model-info` return deterministic mock results with `"mock": true`. A visible **MOCK AI** badge appears wherever AI output is shown (ticket popups on the map). No hosted, pretrained or downloaded models of any kind.
- **Demo data (brief §12):** 4 wards (Kalyan East, Kalyan West, Thane, Dombivli), 20 points of interest, 6 workers, 8 demo citizens with home pins within 100 m of at least 4 seeded tickets, and 15 tickets at varied statuses/priorities covering all the scenarios in the brief (school pothole P1, hospital pipe burst P1 via safety rule, school pothole cluster P1, trivial issue with 50 confirms P3/P4, conflict case, Review-tab ticket, disputed closure, pending-closure ticket). Seed tickets also include fixed ones and tickets created by the demo citizens, as the feed will need later.
- **Demo logins:** one demo account each for citizen, admin (Roads + Kalyan East), admin_all, and worker, shown on the login page while demo mode is on.
- **Photos:** plain labelled grey placeholders ("Placeholder – pothole") until real images are added to the seed-images folder.
- **Config file:** every threshold and weight from §5 of the brief (radii, GPS/blur limits, vote thresholds, priority safety limits, model thresholds, page size, `DEMO_MODE`, `OTP_MODE=off`, etc.) in a single config file, with the neighbour radius constrained to 50–100 m.
- **Health check:** `GET /health`.
- **Data foundation:** all collections from the brief created, with geo indexes on report location, POI location, ward geometry and user home pin. Authentication sits behind a small replaceable auth service, with `phoneVerified` always false, so OTP can be added later.
- **Not built in Phase 0:** reporting flow, camera, text engine, real AI, duplicates, routing logic, priority engine, admin actions, voting, feed, worker closure, analytics, WhatsApp, OTP, SLA.

## User flow
1. Visitor lands on a 3-step explainer and chooses Register or Login.
2. A citizen registers, picks a home pin on the map, accepts the consent text, and lands on the Citizen home shell.
3. An admin or worker logs in with a seeded account and lands on their own shell; a user cannot open another role's screens.
4. The admin opens Map to see their in-scope tickets as coloured markers and taps one to see its summary with the MOCK AI badge.
5. A "Reset demo" control (demo mode) restores the seed data.

## UI/UX feel
Civic blue and white, large touch targets, mobile-first, readable outdoors. Status chips and priority badges follow the P1 red / P2 orange / P3 yellow / P4 green scheme. The "why" is shown next to any AI output, and MOCK AI is always visibly flagged.

## Implementation phases
1. **Phase 1 (built now, the brief's Phase 0):** foundation as described above.
2. **Phase 2 (later, on instruction):** the brief's Phases 1–9 — citizen report flow, text engine, AI loaders, fusion, duplicates, routing, priority engine, admin dashboard actions, neighbour verification, feed and review tab.
3. **Phase 3 (later, on instruction):** the brief's Phases 10–13 — worker closure, final status rules, analytics, tracking and polish. WhatsApp/SLA (brief Phase 14) and OTP (Phase 15) stay on hold.

Work stops after Phase 1 and waits for "Do Phase N".

## Assumptions
- Authentication is custom phone + password with JWT, as requested, instead of platform-managed sign-in; this is a deliberate follow-the-brief choice.
- The map is visible to admins only, as chosen. Citizens and workers get no map in this phase.
- The Admin tabs exist in the shell with placeholder content; only the Map shows live data.
- Seed passwords are simple demo passwords, shown on the login page in demo mode only.
- The "Reset demo" button is shown to admins in demo mode.
- Ticket locations and POIs are plausible fictional points around Kalyan/Thane, not official data; ward polygons are simplified approximations.
- Image storage uses local server storage (Cloudinary only if its environment variable is present); no images are uploaded in this phase.
- Mock detections for seeded tickets are fixed values chosen to match each scenario.

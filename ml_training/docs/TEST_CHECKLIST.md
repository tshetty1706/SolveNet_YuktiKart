# SolveNet: End-to-End Test Checklist (web app + models)

How to use: test on a **phone** (camera + GPS) and on a **laptop** (admin screens). Use the demo accounts on the login page. Tick each box. Write down anything that fails (screen, what you did, what you saw), then send ALL failures to Emergent in ONE message.
Test photos: `D:\solvenet_hackathon\test_pack\` (13 labelled photos), `seed_pack\`, and your own phone photos.
**Do not press "Reset demo" until the very end.**

---
## A. Models work (do this first)
**A1. In the terminal** (see "Run the models in the terminal" below)
- [ ] `run_models.py test_pack` runs with no error and saves 13 annotated photos in `runs\demo_out`.
- [ ] Pothole photos: ROUTER says pothole (about 1.00) and DETECTOR finds 1 or more boxes.
- [ ] Garbage photos: ROUTER says garbage. Flood photos: ROUTER says waterlogging.
- [ ] Open 3 annotated photos: boxes sit on real potholes (a few missed or extra boxes is normal).
- [ ] Known weak spots (not bugs): the tiny `garbage_2.jpg` may say "other"; the detector sometimes draws a low-confidence box on a non-pothole.

**A2. Inside the app**
- [ ] `<your app link>/api/ai/model-info` shows `mock: false` for both models, and the router classes in the order garbage, other, pothole, waterlogging.
- [ ] No "MOCK AI" badge on new reports.
- [ ] The router file in the app is v5 (SHA-256 `68270a6d2c2b4fff72e77b1bab5c5b146d77cf2eb63baa587e9166838c9adc4c`). Ask Emergent to print it if unsure.
- [ ] Report with a pothole photo: category suggestion = Road damage, and the reason text mentions the pothole count.
- [ ] Report with a photo of yourself (webcam) and one of a desk object: suggestion = Other, or at least changeable and not forced.
- [ ] Same test-pack photos give the same labels in the app as in the terminal.

## B. Sign-up, login, profile
- [ ] Register a new citizen: name, 10-digit phone, password of 8+ characters, home pin on the map, consent text, "help verify nearby" switch.
- [ ] A 9-digit phone, a short password, or a duplicate phone is refused with a clear message.
- [ ] Log in and log out. A wrong password 10 times locks the account for a while.
- [ ] Profile shows the area name and ward. "Change home locality" works once, and a second change is refused (30-day limit).
- [ ] Demo accounts (citizen, admin, admin_all, worker) each land on their own screens.

## C. Report flow (phone)
- [ ] Live camera opens; there is NO gallery option (unless the demo flag is on). Retake works.
- [ ] Location card says "You are currently at: <place>", accuracy, source (GPS / Map pin / Simulated), and a small map.
- [ ] Accuracy over 50 m shows the weak-signal warning, and you can still submit.
- [ ] "Check my location again" refreshes the card. Denying location shows the map-pin fallback and asks you to confirm.
- [ ] "Simulate location" (demo) changes the location used, with presets for each ward and near a school and a hospital.
- [ ] The report NEVER silently uses your home pin as its location.
- [ ] Category is pre-selected and editable. "Other" shows a text box. Description is optional.
- [ ] After Submit: a tracking ID you can copy, "Reported at <place> / accuracy / source", and a notification.
- [ ] Hindi/Hinglish text works: "road pe bada khadda hai" gives Road damage.
- [ ] Blurry photo: asked to retake but still accepted, flagged "low quality".
- [ ] Same photo submitted twice: flagged "possible reused image", NOT rejected.
- [ ] Router says "other" with low confidence and no text: ticket becomes REVIEW_REQUIRED.
- [ ] More than 10 reports in an hour: a polite limit message.

## D. Duplicates
- [ ] Same pothole twice from the same spot: ONE ticket, "2 reports", and the citizen is told it was added to an existing ticket.
- [ ] A report about 45 m away: new ticket marked "possible duplicate".
- [ ] A report more than 60 m away: separate ticket.
- [ ] Admin Merge and Split work (a reason is required) and appear in the audit history. "Keep separate" clears the flag.

## E. Ward, routing, priority
- [ ] Ward is correct for each preset; "Near <school/hospital>, <ward>" appears when close.
- [ ] A location outside all wards shows "Outside jurisdiction" for admin_all only.
- [ ] Road damage goes to Roads & Traffic, garbage to Solid Waste, drainage to Drainage. The Roads admin does not see other departments' tickets.
- [ ] Every ticket shows a badge like "Critical Priority 92/100" and an S/R/C breakdown with plain reasons.
- [ ] Pothole cluster near a school = P1; hospital pipe burst with 2 votes = P1 (safety rule badge); trivial garbage with 50 confirms = P3/P4.
- [ ] Lists are sorted with the highest priority first.

## F. Admin actions (laptop)
- [ ] Confirm moves a ticket to Confirmed. Reject (reason) closes it as invalid and notifies the reporter.
- [ ] Request more evidence notifies the reporter; the reporter adds a photo on the Track page and the ticket returns to New.
- [ ] Transfer department needs a reason (5+ characters), moves the ticket to the new queue and releases the worker. A third identical mismatch raises a flag.
- [ ] Assign worker: the dropdown shows workload ("Rahul M. (2 active tasks)"), status becomes In Progress, the worker is notified.
- [ ] Every action appears in the History list. A citizen or worker cannot call admin actions (blocked).

## G. Neighbours: notifications, feed, votes, review
- [ ] A new ticket sends a notification (photo, place, distance, three buttons) to eligible neighbours only: opted in, inside the radius, not the reporter. Max 5 per day.
- [ ] The Nearby feed shows only issues within the radius, with Newest / Priority / Nearest tabs and category chips.
- [ ] Voting in the feed marks the notification as answered; the second attempt says "already voted". The reporter sees "Your report" and no buttons.
- [ ] Votes change the priority breakdown (C goes up). "Cannot verify" changes nothing.
- [ ] 3 or more votes with half "fake": the ticket moves to the Review tab; Dismiss and Close as invalid both work.
- [ ] No screen shows another person's name, phone or home location. "Hide from feed" works.

## H. Worker and closure
- [ ] Worker sees only assigned tasks, P1 first, with a working Navigate link.
- [ ] Submitting far from the site is BLOCKED ("You must be at the issue site"). "At the issue site" works. Weak GPS is blocked with a message.
- [ ] Closure photo that still shows the pothole returns silently to the worker (no citizen notified).
- [ ] A passing closure shows in the admin's Pending Closure Approval with both photos and GPS points.
- [ ] Approve notifies the reporter and neighbours. Reject sends it back with a note.

## I. Final status
- [ ] Use Fast-forward 7 days / Finalize now on test tickets and reproduce: reporter fixed + neighbours fixed = Verified closed; reporter fixed + no votes = Verified by reporter; tie = Disputed; no votes at all = Inconclusive; reporter "not fixed" = Rejected (worker re-tasked).
- [ ] Disputed / Rejected / Inconclusive appear in Escalated; Accept closure and Reopen (reason) work.
- [ ] Verified tickets appear in the feed as "Verified fixed" with before and after photos.

## J. Map and insights
- [ ] Admin Map: Markers, Heatmap (no error, glows red near P1) and Corridors (3+ tickets within 250 m) all work.
- [ ] Insights charts load. A citizen cannot open Insights or the admin screens.

## K. Security and privacy
- [ ] Logged-out visitors cannot open citizen, admin or worker pages.
- [ ] A citizen cannot see other citizens' reports in Track (only their own).
- [ ] Uploading a non-image file is refused. Very large photos are handled.
- [ ] Passwords are never shown anywhere.

## L. Phone and robustness
- [ ] 360x800 phone screen: nothing overflows, buttons are easy to tap.
- [ ] Slow network or airplane mode shows a friendly error and a retry, never a blank screen.
- [ ] Landing page, About page (limits, data credits) and the Demo-mode banner look right. No placeholder text.

## M. Before the demo and before publishing
- [ ] Everything above passes (or known issues are listed and accepted).
- [ ] **Reset demo** (confirm it restores 15 seed tickets and removes your test accounts).
- [ ] Publish, then open the PUBLIC link on your phone and run one full story: report, admin confirm, assign, worker closure, approve, neighbour vote, fast-forward, verified.
- [ ] Cancel the monthly auto-renewal after the event.

---
# Run the models in the terminal
Open PowerShell and run:
```powershell
cd D:\solvenet_hackathon

# 1. Both models on the 13 test photos
.\env\Scripts\python.exe scripts\run_models.py test_pack

# 2. Both models on ONE photo of yours (use your own path)
.\env\Scripts\python.exe scripts\run_models.py "D:\solvenet_hackathon\test_user\my_photo.jpg"

# 3. A whole folder, lower detector threshold to see weaker boxes
.\env\Scripts\python.exe scripts\run_models.py my_test_photos --conf 0.15

# 4. Use the GPU
.\env\Scripts\python.exe scripts\run_models.py test_pack --device 0
```
Output per photo: the router's category with probabilities, the detector's pothole count with a confidence for each box. Annotated photos (boxes drawn) go to `runs\demo_out\`: open them to look.
Model files used: `handoff\pothole_best.pt` (detector) and `handoff\router_v5_best.pt` (router).
Accuracy numbers (measured on our validation photos) are in `CLAUDE.md`. A new model needs a new test: run `run_models.py` on `test_pack` and compare.

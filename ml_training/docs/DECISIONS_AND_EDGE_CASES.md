# SolveNet: Decisions, Features and Edge Cases (final plan)

## 1. One-line flow
Citizen photo + GPS → AI + text check → duplicate merge → ward + nearby school → priority score → admin confirms → worker fixes at the site → AI check → admin approves → neighbours + reporter verify (7 days) → final status.

## 2. Decisions
| Topic | Decision | Why |
|---|---|---|
| Roles | 3: citizen, admin (scoped by department + ward, or "all"), worker | Matches Notion; fewer screens |
| Models | YOLOv8n detector + YOLOv8n-cls router, trained from zero on own PC | Hackathon rule; detector gives count/area |
| Router classes | garbage, other, pothole, waterlogging | Notion categories; leak/light = text only |
| Priority | **P = S(40) + R(30) + C(30)**, one number per ticket | Simple, explainable, same number feeds the heatmap |
| Levels | P1 ≥80, P2 60–79, P3 35–59, P4 <35 | Clear actions |
| Safety rule | (S ≥25 or text urgency CRITICAL) and school/hospital within 100 m → P1; emergency words → P1 | A real emergency must not wait for votes |
| Duplicates | Same category + ≤30 m + ticket open → join. 30–60 m → "possible duplicate" for admin | Simple; old weighted score missed same-spot photos from other angles |
| Neighbour | Home **pin** chosen at registration; neighbour radius **50–100 m inclusive (default 100)**; one radius for notifications, feed and voting | Stable (GPS moves); private; simple |
| Voting words | Report: Confirm / Fake / Cannot verify. Closure: Fixed / Not fixed / Cannot verify | Different questions |
| Review tab | ≥3 responding votes and ≥50% fake → flagged; admin dismisses or closes as invalid | One neighbour cannot kill a real complaint |
| No person score | Decisions logged on the ticket only | Avoid unfair hidden reputation |
| Closure | Worker at site (50 m) → AI check → admin approve → 7-day vote → status table | Stops fake fixes and spam |
| Notifications | In-app only | WhatsApp on hold |
| Nearby feed | Scrolling card feed (Instagram/LinkedIn-like layout, none of their social features) of issues within the neighbour radius (default 100 m); every card is votable; no comments/likes/names | Builds trust and speeds verification without moderation work |
| One action across channels | Feed, notification and (later) WhatsApp show the same item; a vote is stored once per ticket+voter+phase and syncs everywhere; votes are final | No double counting; WhatsApp can be added without changing logic |
| OTP / phone verification | **On hold (Phase 15).** Sign-up with phone + password only | Saves setup time; Twilio Verify needs a paid plan; provider to be chosen later |
| WhatsApp / SLA | **On hold** (Phase 14) | Team decision; Meta key kept in env only |
| Images | Cloudinary, local fallback | Never blocked |
| Stack | React + Vite + Tailwind + Leaflet + Recharts; FastAPI + JWT; MongoDB | Free, fast to build |

## 3. Features by role
- **Citizen:** register with home pin · live camera report · AI category suggestion · tracking ID · track status · nearby issues to verify · notifications · change home locality (limited).
- **Admin:** 5 tabs (New, In Progress, Pending Closure, Escalated, Review) · priority breakdown · confirm / reject / request evidence / transfer / assign / merge / split · approve closure · heatmap + analytics · audit log.
- **Worker:** assigned tasks by priority · Navigate link · live-camera closure photo with site check.
- **AI:** detector boxes + router label + text rules + fusion + blur/reuse checks.

## 4. Edge cases and how we handle them
### Reporting
| Case | Plan |
|---|---|
| GPS denied, off or timed out | Map-pin fallback; user must confirm the pin; home pin is NEVER used silently; source label shown (GPS / Map pin / Simulated) |
| Preview opened inside a frame | Browser blocks location there; open the app in its own tab or on a phone |
| GPS inaccurate (>50 m) | Warn user; low-location-confidence flag; admin sees it |
| User unsure where the report will be filed | "You are currently at {place}" card with accuracy bands (good ≤20 m, fair ≤50 m, weak >50 m), small map, "Check my location again" button; result screen repeats place, accuracy and source |
| Place name lookup fails | Fall back to ward name, then coordinates; never blocks submitting |
| Outside every ward | "Outside jurisdiction", admin picks manually |
| Old / gallery photo | Live camera only; `ALLOW_GALLERY_UPLOAD` off |
| Same photo reused | pHash match → flag only, never auto-reject |
| Blurry photo | Ask to retake; still accepted, flagged |
| Spam reports | 10 per hour per user limit |
| No text, vague text | Use image result |
| Text and image disagree | Use citizen category; strong conflict → REVIEW_REQUIRED |
| Several issues in one photo | Multi-label; one primary category for routing |
| Bad network | Compress to ~500 KB; show retry message |

### AI
| Case | Plan |
|---|---|
| Model file missing | Mock result with visible MOCK AI badge, never silent |
| Model crashes | Report still accepted, "AI unavailable", admin reviews |
| Router unsure ("other", low confidence) | REVIEW_REQUIRED |
| No model for leaks / lights / trees | Text-only, "needs admin confirmation" |
| Water-filled pothole (looks like both) | Detector + router both shown; admin decides |
| Weak from-zero model | Admin gate is the safety net; honest numbers on slides |

### Duplicates
| Case | Plan |
|---|---|
| Same pothole, other angle | ≤30 m same category joins ticket |
| Two real potholes 20 m apart | May merge; admin can **split** |
| Similar but 30–60 m away | "Possible duplicate", admin merges or keeps separate |
| Duplicate of a closed ticket | New ticket (closed tickets are not matched) |

### Priority
| Case | Plan |
|---|---|
| Trivial issue, 50 confirms | Low S, R=0 → stays P3/P4 |
| Pipe burst near hospital, 2 votes | Safety rule → P1 |
| Many duplicates | Raise C only; one heatmap point |
| Open manhole / live wire words | Forced P1 for human review |
| Score changes later | Recomputed on new reports or votes, reason re-stored |

### Neighbours and voting
| Case | Plan |
|---|---|
| Citizen travels (GPS changes) | Uses saved home pin, not live GPS |
| Citizen moves house | Change home locality (once per 30 days) |
| Fake home pin to vote | Distance rechecked at vote time; cooldown; limitation stated |
| Reporter votes on own report | Blocked |
| Voting twice | One vote per user per ticket per phase |
| Nobody nearby | Reporter's own report still goes to admin |
| Too many alerts | Max 5 per user per day; "Nearby issues" page keeps the rest |
| "Cannot verify" | Counts for nothing |
| Votes from far away | Rejected by server |

### Review (fake votes)
| Case | Plan |
|---|---|
| 1–2 angry neighbours | Under 3 votes → no flag |
| Real P1 gets flagged | Stays active and visible; admin decides |
| Admin dismisses | Not re-flagged by old votes |
| Prank report | Admin "Close as invalid" with reason; no person score |

### Closure
| Case | Plan |
|---|---|
| Worker far from site | Submit blocked (50 m) |
| Weak GPS | Blocked with "move to open sky" |
| Old / gallery closure photo | Live camera only |
| Defect still visible | Silent return to worker, citizens not bothered |
| Garbage / water still seen | Router ≥0.60 → silent return |
| Blurry closure photo | Silent return, retake |
| Rogue worker photo | Admin sees both photos + GPS before any broadcast |
| Admin rejects | Back to worker with note |
| Reporter fixed, neighbours silent | VERIFIED_BY_REPORTER after 7 days |
| Reporter fixed, neighbours say not | DISPUTED → Escalated |
| Reporter not fixed | REJECTED or DISPUTED → Escalated, worker re-tasked |
| Reporter silent, neighbours fixed (≥2 votes) | VERIFIED_BY_NEIGHBOURS |
| Equal votes (tie) | DISPUTED or INCONCLUSIVE → admin decides |
| Nobody answers | INCONCLUSIVE → admin audits |

### Admin and system
| Case | Plan |
|---|---|
| Wrong department | Transfer with reason; mapping error counted; flag after 3 |
| Worker unavailable | Reassign worker |
| Admin outside scope | Cannot see the ticket (scope filter) |
| Every action | Append-only audit log |
| Demo without real location | DEMO "Simulate location" switch |
| Demo needs 7 days | "Fast-forward 7 days" and "Finalize now" |
| Cloudinary keys missing | Local storage |
| Reset demo | One button |

### Feed
| Case | Plan |
|---|---|
| No home pin | Prompt to set home locality |
| Issue just inside the radius (e.g. exactly 100 m) | Included (distance ≤ radius); just outside → not shown |
| Already voted | Card shows "You confirmed ✔" instead of buttons |
| Vote in feed, then tap the notification | Notification shows answered; no second vote |
| Two taps / two devices at once | Idempotent: second request returns "already voted" |
| Wrong tap | Votes are final in this build (stated in the UI before confirming) |
| Notification cap (5/day) | Limits pushes only; the feed still shows everything in radius |
| Later WhatsApp reply | Same vote endpoint with channel=whatsapp; same sync |
| Own report | "Your report" badge, no voting |
| Invalid / hidden / flagged ticket | Not shown (admin can Hide from feed) |
| Faces / number plates in photos | Notice at report time; admin Hide from feed |
| Other people's location | Never shown; reporter appears as "A neighbour" |
| Many issues | 10 per page, cursor pagination, geo index |
| Fixed issue | Stays 14 days as a "Verified fixed" before/after post |
| Empty feed | "No issues near you" state |

### Accounts without OTP
| Case | Plan |
|---|---|
| Fake accounts | One account per phone, 8-character passwords, sign-up limit (5/hour/IP), login lockout |
| Fake neighbour votes | Vote counts only if the voter's home pin is within the neighbour radius; re-checked at vote time; votes feed C only, never auto-reject |
| Many accounts by one person | Possible without OTP; admin sees sign-up time and vote patterns; stated as a limit on the About page |
| Password guessing | 10 failed logins/hour then lockout |
| Later upgrade | `AuthService` + `OtpProvider` interface; Phase 15 |

### Privacy
| Case | Plan |
|---|---|
| Home pin exposure | Never shown; neighbours see "about 45 m" only |
| Phones | Masked for admins; hidden from workers |
| Consent | Text at registration |
| Secrets | Environment variables only |

## 5. Known limits (say honestly)
No OTP verification (accounts are unverified) · GPS/EXIF can be spoofed (weights, not proof) · no AI-fake-image detection · small from-zero models · weights are proposed, not BMC standards · 500 unique waterlogging photos · demo data only · not tested with real citizens.

## 6. On hold
WhatsApp (Meta API key exists, kept in env), SLA timers, video capture, admin CRUD screens.

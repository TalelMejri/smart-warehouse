# LOGISPARK — TSYP14 Phase 2 prep (pitch + live demo in 7 min + Q&A)

## Context
Phase 2 is scored on **Report rigor (15) + PoC implementation (15) + Technical presentation (15)**, and the
jury wants to see the **AS-IS → TO-BE progression**. Tomorrow = 7 minutes for presentation AND live demo.
The current pitch is ~830 words ≈ **6 min spoken alone**, so there is no room for the demo. It must be cut to
~3:40 and the demo must **replace slides 12–15** (features), not repeat them. The pitch also lacks two things
a *technical* jury scores: the **architecture** and the **risk formula**.

Verified in the code/report: 7 zones / 82 positions, 79 digital movements, 6/6 exits QC-approved, 2/2 expired
lots flagged, 4.45 / 3.40 / 2.40 scores, 53 unit tests + 15 security-rule attacks + 34 e2e checks, both live URLs
up (test-8f6d7.web.app, smart-warehouse-liart.vercel.app). Demo data dates are **relative to today**, so
"Restore demo data" always gives the same story (LOT-006 expires in 5 days, LOT-019 pending QC).

---

## 1. 7-minute running order

| Time | Part | Who |
|---|---|---|
| 0:00–2:05 | Slides 1–11, trimmed text below | Speaker 1 |
| 2:05–4:35 | **Live demo** (replaces slides 12–15) | Speaker 2 at laptop + teammate holding QC phone |
| 4:35–6:20 | Slides 16–19 (results, impact, limits) | Speaker 1 |
| 6:20–7:00 | Buffer | — |

### Trimmed pitch (≈500 words)
**[1–3]** Good morning. Imagine a warehouse with hundreds of products where nobody can say, right now, where a lot is, whether quality control has released it, or whether it has expired. That is what we found at Derbigum Africa, a manufacturer of waterproofing and insulation materials. We are LOGISPARK.

**[4–6]** On our site visit we saw three problems. Quality: lots waiting for QC are marked with a piece of white tape, and a lot awaiting QC was reportedly shipped to a customer. Organisation: overlapping storage areas, and some chemical products stored outdoors. Monitoring: a full inventory only every six months, expired products found by chance, and QAD updated late from paper.

**[7–8]** We mapped the ten-step AS-IS process, from arrival to finished-goods storage, and placed four bottlenecks on it. The root causes: movements recorded on four kinds of paper slips, no storage rules, and inventories that are too rare. The result: up to 30 minutes to find a misplaced product.

**[9–10]** We compared three technologies on five weighted criteria. RFID performs best technically, but it costs more and humidity and chemicals disturb it. Computer vision needs cameras and a complex installation. A QR-code app scored 4.45 out of 5, against 3.40 for RFID and 2.40 for vision, because cost and feasibility count for 45 % for a plant of this size. Its one weakness is that it only knows the last scanned location. We compensate for it with hard rules, alerts and a daily count.

**[11 + architecture]** LOGISPARK is an installable web app. It runs on the phones operators already have, with printed QR labels and a Firebase cloud back end. Security rules enforce every role on the server, and more than 100 automated checks test the business rules and the security. Let us show you, live.

→ **DEMO** (section 2)

**[16–17]** What changed? The process keeps the same ten steps, but each one is now a scan or a form. In our proof of concept, finding a product goes from about 30 minutes to one search. Four kinds of paper slips are replaced: 79 movements were recorded digitally. The six-monthly inventory becomes 10 risk-ranked locations a day, about 20 minutes of work. 6 out of 6 exits had a prior QC approval, and 2 out of 2 expired lots were flagged automatically.

**[18]** Technically, every lot has one digital record and a QC gate that cannot be bypassed. Economically, no special hardware is needed, only labels, and losses from expired stock go down. Environmentally, there are zero paper slips and less chemical waste.

**[19]** Our limits: the app depends on operators scanning every movement, QAD integration is the next step, and the risk weights must be calibrated with real counts. The hit-rate KPI is built to do that calibration. Next comes a pilot at Derbigum Africa. From white tape to a rule the system enforces. Thank you.

---

## 2. Live demo script (2:30)

**Devices.** The laptop is projected and signed in as **supervisor**. The phone is held by a teammate and signed in as **qc1** (QC inspector). Only the QC role can approve, so the supervisor cannot do this step. Open every tab before you go on stage. Never log in live.

| t | Do | Say |
|---|---|---|
| 0:00 | Laptop: **Warehouse map** → search `LOT-006` | "Finding a misplaced product took 30 minutes. Now it is one search: zone, shelf, position RM-Z02-S02-P1. Striped means waiting for QC. That is the digital white tape." |

| 0:20 | `Ctrl K` → `LOT-019` → lot page | "Every lot has a QR label and a full history. This one is waiting for QC, so the red panel says **dispatch blocked**. The white tape is now a rule." *(Optional: Inventory → exit tab → try to dispatch LOT-019 → BLOCKED, "and the blocked attempt is logged in the audit trail.")* |

| 0:50 | Teammate on the phone: **QC gate** → LOT-019 → **Approve**. Hold the phone up. | "Our QC inspector releases it from her phone. Watch the screen." The laptop updates live to *dispatch allowed*. "Only the QC role can do this. It is enforced on the server, not just hidden in the menu, and the decision is signed QC-01 with a timestamp. Storekeepers just received a put-away task." |
| 1:20 | Laptop: **Inventory → Count & adjust** | "No more six-monthly inventory. Every day the app ranks every location with a transparent formula: movements, past errors, expiry, value and time since the last check. It picks the 10 riskiest locations, plus one random check." Tap LOT-006 → `1200` → Record → **Match**. "The count is blind: the operator never sees the system quantity." |
| 1:50 | **Assistant** → `Où est LOT-006 ?` (or `What is waiting for QC?`) | "Operators can ask in French, English or Arabic. It is free, it reads live data and it can never change anything." |
| 2:05 | **Performance & KPIs** | "For the manager, every indicator is now measured, not estimated: record accuracy, 180-day coverage, QC compliance and FIFO." |

If you are ahead of time, switch to **العربية** (the app goes right-to-left) or show the 3D landing page.

### Preparation tonight
1. **Rehearse 3 full runs with a stopwatch.** If you go past 6:30, cut demo row 1:50 (the assistant).
2. **Record a backup video** of the exact demo (Win+G → record). If the network fails, say "same app, recorded this morning" and play it.
3. **Print QR labels** for LOT-019 and LOT-006 from `/labels` and bring them as props. Scan with the **in-app Scan QR** page, not the native camera: the camera opens a separate browser session that is not signed in.
4. **Network:** bring a phone hotspot. If the first URL is slow, use the second one (same data).

### Morning checklist
1. About 15 min before: supervisor → **Restore demo data**. After that, nobody touches the data.
2. Check: LOT-019 is *pending QC* and the count plan shows *0 / 10*.
3. Backup lot if LOT-019 is already approved: **LOT-021** (finished good, pending QC).
4. Projector setup: **light theme**, browser zoom 110–125 %, notifications and sleep off, phone brightness at maximum.

### Numbers the jury may see on screen; be ready
- **Record accuracy 73 %**: "The demo dataset contains deliberate errors so that every rule fires. The app found them. On site the target is ≥ 95 %."
- **FIFO 83 %**: "One justified override in 6 exits. The app requires a reason and raises an alert."
- **97 % coverage within 180 days**: one lot has no location (the outdoor pallet). The system flags it on purpose.

---

## 3. Q&A bank (answer in at most 20 seconds, then stop)

**Problem and methodology**
- *Are the baseline numbers measured?* No. 30 min and "twice a year" are site-visit estimates from Derbigum staff, and the report says so. That is exactly why the app now **measures** every KPI, so the baseline can be confirmed during the pilot.
- *How did you choose the weights (25/25/20/15/15)?* Cost and feasibility matter most for a mid-size plant with no IT budget for hardware. Sensitivity check (computed from Table 2): RFID only overtakes QR if technical performance weighs **more than about 63 %** of the decision. Vision never wins.
- *Why not a simple 1D barcode?* A QR code holds a full URL. Any phone camera opens the lot record with no app and no dedicated scanner. It is also standardised (ISO/IEC 18004) and still reads when partly damaged, thanks to error correction.
- *Why not RFID, since it is "better"?* RFID reads have trouble near liquids and metal, and with humidity. Field studies (Goyal et al. 2016) found RFID did not improve backroom stock accuracy. Tags and readers also cost money. QR + rules gives most of the benefit at the cost of labels.
- *Standards?* ISO 9001:2015 §8.5.2: identification, status and traceability. ISO/IEC 18004 for the QR code. FIFO/FEFO, ABC/Pareto and cycle counting are established practice.

**Technical**
- *Architecture?* A React + TypeScript PWA. Firebase Auth + Firestore with real-time sync. Business rules are pure functions shared by the UI and the tests. Firestore security rules re-check on the server what matters most: only QC decides, the audit trail is append-only, nobody can recount their own count, and only a supervisor adjusts stock.
- *What if two people edit at once?* Every write is a transaction checked against a revision number, so nothing is ever silently overwritten. You saw it live: the phone approved and the laptop updated.
- *What if there is no Wi-Fi in the warehouse?* Honest answer: the app opens offline, but recording a movement needs a connection (4G works). An offline queue is on the roadmap. Do **not** claim full offline support.
- *Where is the AI?* Deliberately, the core is **rule-based and explainable**. In a quality-critical process, an operator and an auditor must understand why a location is counted or a lot is blocked. The risk score is a transparent weighted formula whose weights can be calibrated from data. The assistant runs free on rules; an optional LLM mode exists on the server.
- *Security / data?* Personal accounts, roles checked on the server, deactivation takes effect immediately, and API keys stay server-side. Tested with 15 direct attacks on the security rules.
- *Scalability?* Firestore scales well beyond one warehouse. The next steps are a server-side rule engine (Cloud Functions) and capacity by weight/volume instead of pallet positions.
- *Testing?* 53 unit tests (rules, FIFO, ABC, count plan, KPIs, assistant), 15 security-rule attacks, 34 end-to-end browser checks across 3 users, plus the T1–T11 scenarios in the report. ⚠️ As of 4 Dec, **3 of the 53 unit tests fail**: the demo data's dates moved, not the rules (see section 4). Fix it, or don't say "all pass".

**Risk-based count**
- *Explain the formula.* R = 0.25·movements + 0.25·past errors + 0.20·expiry + 0.15·value + 0.15·time since last check, each factor scaled 0–1. Mandatory locations come first: a recount, a location not checked for 180 days, a lot expiring within 30 days. Then come the highest scores, then one random check.
- *Why a random check?* It validates the targeting. If random counts find as many errors as risk-based ones, the weights are wrong. The KPI page compares the two hit rates (33 % vs 0 %, but the random sample is small, as we say in the report).
- *Why 10 per day?* 82 positions ÷ 10 ≈ every location visited in about 8 working days if nothing else changed, and the 180-day maximum is guaranteed. 10 is a supervisor setting.
- *Why blind counts and a second operator?* A visible system quantity biases the counter. Having a second person recount separates counting errors from real differences, and only real differences reach the supervisor, who must give a root cause.

**Impact and adoption**
- *Cost of the solution?* No hardware beyond the existing phones/PCs. Labels cost a few millimes each. Hosting fits within the Firebase/Vercel free or low-cost tiers at this scale.
- *Where does the ≈13 k TND/year of expired-stock savings come from?* ⚠️ **Nothing in the repository explains how it was calculated.** Before tomorrow, the team must agree on the derivation (expired value per inventory × frequency, or similar) or not use the number. In the demo data, 2 594 TND is expired and 2 940 TND is expiring.
- *What if operators don't scan?* That is the main risk, and we name it. Mitigations: the app refuses to move or dispatch anything that has not been scanned and placed, missing locations raise alerts, the daily count catches drift, and the app is available in French and Arabic on their own phones.
- *Labels in outdoor and chemical conditions?* Use laminated or synthetic labels. A damaged label can be reprinted from `/labels` in seconds. QR error correction tolerates partial damage.
- *QAD integration?* LOGISPARK manages the floor (lot, position, QC status). QAD keeps the accounting stock. Phase 3: export movements to QAD, then an API link. We already map QAD location codes (PBMP01, PBIN01…) to our zones.
- *Did Derbigum validate this?* Say only what is true: the site visit, who you met, and whether they have seen or will receive the app.
- *Environmental impact in numbers?* 4 slip types × the daily number of movements = sheets saved. Avoided expired chemicals = fewer hazardous-waste disposals. If asked for exact figures, call them estimates pending the pilot.

**Traps: never say**
- "Real-time location tracking": it is the last **scanned** location.
- "AI predicts errors": it is a weighted formula.
- "Works fully offline."
- That the PoC numbers are real company data: they come from a realistic sample dataset.

---

## 4. Consistency fixes to make before tomorrow (team decides)
- The pitch's "chatbot" line → say "assistant in 3 languages, free, read-only".
- The report title says "AI-Assisted" while the body says "no AI": prepare the *Where is the AI?* answer above.
- README says 45 unit tests and the report says 53 (the code has 53): use **53** when speaking.
- The 13 k TND figure: justify it or drop it.

- **3 FIFO unit tests fail since 3 Dec (50/53 pass).** `LOT-001` has a fixed receipt date (2026-10-01) but
  `LOT-002` is received "62 days ago" (`src/data/seed.ts`, line 89). LOT-002 is now *newer* than LOT-001, so FIFO
  (correctly) recommends LOT-001 first, and `tests/rules.test.ts` still expects the old order. The rule
  works; the test data drifted. Fix: give LOT-002 a fixed date older than LOT-001 (e.g. `rd: '2026-09-20'`).
  It changes nothing in tomorrow's demo script (FIFO picking is not in it). Do not redeploy the night before
  unless you rehearse again afterwards.

## Final check after rehearsal
- **Restore demo data** and check that LOT-019 is pending again and the count plan shows 0 / 10.

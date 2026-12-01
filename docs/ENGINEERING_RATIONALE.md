# Engineering rationale

Every feature answers an observation from the industrial visit. Observations are reported issues, not measurements. The same content is available in English, French and Arabic on the in-app page **Engineering rationale** (`/rationale`).

### Digital receiving
- **Observed problem:** Paper entry slips; reported stock update delays.
- **Technical mechanism:** Validated form creates the lot record and a RECEIPT event instantly.
- **Business rule enforced:** Quantity > 0; expiry after manufacturing date; expired goods refused; lot starts PENDING_QC.
- **How the jury can validate it:** Receive a lot and see it on the map, in stock and in the audit trail immediately. (in-app: `/inventory?tab=receive`)
- **KPI:** Paper-based movements; traceability completeness.

### QR lot identification
- **Observed problem:** Difficulty locating products and identifying lots.
- **Technical mechanism:** Unique ID per lot encoded as a URL in a printable QR label.
- **Business rule enforced:** One ID per lot; a scan opens the digital record only (no physical verification claimed).
- **How the jury can validate it:** Scan LOT-001 with a phone or the camera page and open its full history. (in-app: `/scan`)
- **KPI:** Average product location time.

### Smart QC gate
- **Observed problem:** Reported incident: a product awaiting QC was sent to a customer; white tape only.
- **Technical mechanism:** QC status on every lot, checked by every pick and dispatch operation.
- **Business rule enforced:** PENDING_QC, REJECTED and EXPIRED lots cannot leave; only QC inspectors decide; decision stores operator + timestamp.
- **How the jury can validate it:** Stock exit: dispatching a lot awaiting QC is BLOCKED; once approved it goes through. (in-app: `/inventory?tab=exit`, `/quality`)
- **KPI:** QC compliance (exits with a prior recorded approval).

### Warehouse digital map
- **Observed problem:** Storage disorganization, overlapping areas, mixed finished / semi-finished goods.
- **Technical mechanism:** Shelf + position per lot, zone placement rules, search with highlighted location.
- **Business rule enforced:** One lot per position; zones accept only their categories and QC states.
- **How the jury can validate it:** Search a product and see its exact position; try moving a raw material into the finished-goods zone. (in-app: `/map`)
- **KPI:** Warehouse occupancy; location time.

### FIFO recommendation
- **Observed problem:** New products sometimes placed behind older ones.
- **Technical mechanism:** Eligible lots sorted by receiving date; quantity allocated oldest-first.
- **Business rule enforced:** Over-picking prevented; picking a newer lot requires a justification, logs FIFO_OVERRIDE and raises an alert.
- **How the jury can validate it:** Production picking: picking a newer lot triggers the FIFO warning. (in-app: `/inventory?tab=pick`)
- **KPI:** FIFO overrides; expiry detection.

### Rule-based alert engine
- **Observed problem:** Expired products reportedly found at inventory without ERP flag.
- **Technical mechanism:** Deterministic rules re-evaluated after every change and daily; auto-flag EXPIRED.
- **Business rule enforced:** Expired: date < today; critical ≤ 7 days; warning ≤ 30 days (configurable); low stock; missing location; pending QC; rejected; FIFO; discrepancy.
- **How the jury can validate it:** Alerts page: expired lots are flagged; change a threshold and watch the alerts update. (in-app: `/alerts`)
- **KPI:** Expiry detection rate.

### Risk-based cycle counting & adjustment
- **Observed problem:** Unreliable stock information; full physical inventory only every six months, so errors, misplaced lots and near-expiry stock are found late.
- **Technical mechanism:** A transparent weighted formula (no AI) scores every occupied location daily: `0.25·movements (30 days, ÷10) + 0.25·record errors in the last 3 counts (÷3) + 0.20·expiry (1 ≤30 d, 0.6 ≤60 d, 0.3 ≤90 d) + 0.15·stock value (÷ highest) + 0.15·days since last check (÷180)`. The daily plan lists mandatory locations first (recount of a difference, not verified for 180 days, expiring within 30 days), then the highest scores and one random check, in walking order. Counts are blind (system quantity hidden).
- **Business rule enforced:** Every location is verified at least once every 180 days (replaces the six-monthly inventory). A difference must be recounted by another operator: a match clears it as a counting error; a confirmed difference can only be adjusted by a supervisor, with a mandatory root cause; previous and new values are recorded. Enforced in the store and in `firestore.rules`.
- **How the jury can validate it:** Count & adjust tab: count a planned location with a wrong quantity as a storekeeper, try to recount with the same account (refused), recount as supervisor, adjust with a root cause. (in-app: `/inventory?tab=count`)
- **KPI:** Record accuracy (target ≥ 95 %), 180-day coverage, hit rate risk-based vs random, root-cause Pareto (`/impact`).

### Digital audit trail
- **Observed problem:** Traceability spread across paper slips.
- **Technical mechanism:** Every action stored as an event: ID, timestamp, operator, before/after, reason.
- **Business rule enforced:** Events are append-only in normal operation; blocked attempts are recorded too.
- **How the jury can validate it:** Filter the audit trail by lot LOT-001 or by operator. (in-app: `/audit`)
- **KPI:** Traceability completeness.

### Production picking & supply
- **Observed problem:** Paper picking lists; lot-to-order link on paper.
- **Technical mechanism:** Pick by MO reference into a staged sub-lot, then confirm supply on the line.
- **Business rule enforced:** Gate and FIFO re-checked at picking; only staged sub-lots can be supplied.
- **How the jury can validate it:** Pick 100 kg of MP-2026-001 and follow LOT-002 → sub-lot → production. (in-app: `/inventory?tab=pick`)
- **KPI:** Paper-based movements; traceability completeness.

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
- **How the jury can validate it:** Scenario A: dispatch is BLOCKED, then approved after QC. (in-app: `/lab?s=A`)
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
- **How the jury can validate it:** Scenario B: picking the newest lot triggers the FIFO warning. (in-app: `/lab?s=B`)
- **KPI:** FIFO overrides; expiry detection.

### Rule-based alert engine
- **Observed problem:** Expired products reportedly found at inventory without ERP flag.
- **Technical mechanism:** Deterministic rules re-evaluated after every change and daily; auto-flag EXPIRED.
- **Business rule enforced:** Expired: date < today; critical ≤ 7 days; warning ≤ 30 days (configurable); low stock; missing location; pending QC; rejected; FIFO; discrepancy.
- **How the jury can validate it:** Scenario C, or change a threshold and watch alerts update. (in-app: `/alerts`)
- **KPI:** Expiry detection rate.

### Cycle count & adjustment
- **Observed problem:** Unreliable stock information; physical inventory only about every six months.
- **Technical mechanism:** Physical vs digital comparison per lot at any time; discrepancy alert.
- **Business rule enforced:** Only a supervisor can adjust; reason mandatory; previous and new values recorded.
- **How the jury can validate it:** Scenario D: a storekeeper is refused, a supervisor adjusts with an audit record. (in-app: `/lab?s=D`)
- **KPI:** Inventory accuracy; stock discrepancy count.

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

### Simulated ERP bridge
- **Observed problem:** Delayed re-keying into QAD ERP.
- **Technical mechanism:** Outbound queue of validated movements exported as CSV / JSON batches.
- **Business rule enforced:** Clearly labelled as not connected; QAD and GPAO stay systems of record.
- **How the jury can validate it:** Export a batch and check that exported events are marked. (in-app: `/integration`)
- **KPI:** Movements awaiting synchronisation.

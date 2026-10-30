# Jury demonstration script — Smart Warehouse
Target duration: **4 minutes** (3 min short version: skip steps 6 and 7). Fits the 5-minute pitch slot.

**Before the jury arrives**
- Open the deployed app on the laptop (projector) and on a phone. Press **Restore demo data** (sidebar footer).
- Language: English (switch to French or Arabic live if useful — the layout flips to right-to-left).
- Optional props: printed QR labels for LOT-001, LOT-021 (pending QC) and LOT-008 (expired) taped on three boxes.
- Operator in the top bar: `WH-01 (Storekeeper)`.

Press **START INTERACTIVE DEMONSTRATION** on the home page. The bar at the bottom tracks the 8 steps; each step turns green when its action is done.

---

### Step 1 — Discover the industrial problem (≈30 s)
**Show:** *What we observed on site* and the incident quote.
**Say:** "During our visit we observed paper entry, exit, transfer slips and picking lists, stock information reported as unreliable and late in QAD, products hard to locate, new pallets in front of old ones, and white tape for products waiting for quality control. One reported failure: a product awaiting QC was shipped to a customer. These are observations — not measurements — and every number you will see in the app is simulated."

### Step 2 — Explore the warehouse (≈30 s)
**Do:** *Next* → the map. Click shelf **RM-Z01-S03**.
**Say:** "Eight zones, 46 shelves, 92 pallet positions. Every lot has a shelf and a position. Striped cells are lots awaiting QC — the digital version of the white tape. Dark cells are expired lots the rule engine has already flagged. The side panel gives the lot, quantity, expiry, QC status and free capacity."
**Optional:** type `resin` in the search bar — the position pulses.

### Step 3 — Scan a product (≈30 s)
**Do:** scan the LOT-001 label with the phone (or click *LOT-001* under *Simulate a scan*).
**Say:** "The QR code is a link to the digital record. Here is the full chain — receiving, inspection, quality control, storage, transfer, picking, production supply — each with timestamp, from/to location, quantity and operator. The scan identifies the record; the operator still checks the goods."

### Step 4 — Test the QC gate (≈45 s) — the key moment
**Do:** Scenario A → **Receive lot** → **Attempt dispatch**.
**Say:** "This is the reported incident. The system answers: **BLOCKED! Quality approval required before dispatch.** The attempt itself is recorded in the audit trail."
**Do:** **Approve QC** (inspector QC-01) → **Retry dispatch** → **DISPATCH APPROVED**.
**Say:** "Only a QC inspector can approve; the decision is timestamped. Paper and tape relied on communication — here it is enforced by the system at every exit."

### Step 5 — Test FIFO (≈30 s)
**Do:** Scenario B → **Create two lots** → **Pick newest lot** → **FIFO WARNING** → **Use … instead**.
**Say:** "Newer pallets placed in front no longer decide what is used. The system recommends the oldest eligible lot and allocates quantities. An override is possible for a real reason, but it is justified, logged and raises an alert."

### Step 6 — Inspect alerts (≈20 s)
**Say:** "Simple, explainable rules — not AI: expired, expiring within 7 or 30 days, low stock, missing location, pending QC, rejected, FIFO violations, discrepancies. Thresholds are configurable. Each alert has a recommended action and is resolved with a note."
**Optional:** resolve the LOT-014 *Missing storage location* alert (the outdoor storage case).

### Step 7 — Compare AS-IS and TO-BE (≈20 s)
**Do:** click AS-IS stage 4 *Quality control* → *See the TO-BE stage*.
**Say:** "Same nine steps; each paper document becomes a validated event. QAD and the GPAO stay the systems of record — our bridge is simulated and labelled as such."

### Step 8 — Impact indicators (≈30 s)
**Say:** "We keep three things apart: **Baseline** — company measurements, which we have not measured yet, so we say so and show how to measure each one on site; **Simulation** — what the prototype computes, and you can see it moved since the start of this demo; **Target** — proposed objectives. Economic and paper estimates are explicitly assumption-based."

**Close:** "Smart Warehouse turns lot identity, location and quality status into rules the system enforces — so the incident we observed cannot happen again."

---

### If something goes wrong
- Camera does not start → use *Simulate a scan* or type `LOT-001` (camera needs HTTPS).
- Data looks different from the script → **Restore demo data**.
- A scenario is half-done → its **Reset scenario** button.
- No network → `npm run build && npm run preview` serves everything locally (fonts are bundled).

### Likely jury questions
- *Is it connected to QAD?* No. The ERP bridge shows the outbound contract (queue, mapping, CSV/JSON) and is labelled "not connected".
- *Where do the KPIs come from?* From the simulation state (see the KPI definitions). No company baseline exists yet; each card states how to measure it.
- *What if the operator scans the wrong box?* The scan identifies the record; physical verification remains a procedure. RFID or weighing could be a later extension.
- *Multi-user?* The prototype runs in one browser; the store actions are designed to become REST endpoints (Laravel + PostgreSQL) for a shared deployment.

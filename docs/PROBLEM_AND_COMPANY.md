# Industrial Context — Company and Problem

Industrial technical challenge · Smart Warehouse

> Source: our industrial visit (photos and notes). Everything below is an **observation or reported issue**, not a measured statistic. Items marked *(to confirm)* were not verified on site.

---

## 1. The company

| Item | Detail |
|---|---|
| Name | **Derbigum Africa** (hippo logo, orange identity) |
| Activity | Manufacturer of construction products, seen on site as powder tile adhesives branded **CERACOL** and **EXTRACOL** *(other ranges to confirm)* |
| Example product seen | **EXTRACOL CB 200** — "Colle Blanche spéciale pour parois verticales et horizontales", **25 kg bags, powder**, shrink-wrapped on pallets |
| Packaging seen | 25 kg paper bags on pallets (stretch-wrapped), large **big bags** (bulk raw materials / special lots), buckets/pails under a black tarpaulin outdoors |
| Information system | **QAD ERP** (stock locations and statuses), plus **GPAO** for manufacturing orders |
| Stock rotation rule | **FIFO** |
| Site | Multi-storage-site setup (QAD location codes show site `PB`, with sub-sites `BK` and `PN`) |

### What we saw in the photos

1. **Indoor warehouse:** pallets of CERACOL and big bags stacked next to each other; yellow safety barriers; a glass control cabin. Finished bags, big bags and loose or torn bags appear close together, with no obvious zone separation.
2. **Outdoor yard:** a pallet of product stored **outside under black plastic sheeting**, next to the building (assembly-point sign visible).
3. **EXTRACOL CB 200 pallets:** well-stacked and wrapped, but identification relies on printed bag labels only. No lot or QR identification is visible at pallet level.
4. **QAD location table (printed on paper):** the company already has a location structure in the ERP:

| Location | Description | Status |
|---|---|---|
| PB999 | Stock atelier MP | PROD |
| PBAT01 | Atelier PB PF | ATELIER |
| PBIN01 | Inspection PB | QUALITE |
| PBIN02 | Laboratoire PB | QUALITE |
| PBMP01 | Magasin MP PB | CONFORME |
| PBMP80 | Consommable PB | PROD |
| PBMP90 | Sortie prêt MP PB | PRET |
| PBMPBK | Magasin MP PB site BK | CONFORME |
| PBMPPB | Magasin MP PB site PB | CONFORME |
| PBMPPN | Magasin MP PB site PN | CONFORME |
| PBNC01 | Zone non conforme PB | NON-CONF |
| PBPF01 | PF local PB | CONFORME |
| PBPF02 | PF export PB | EXPORT |
| PBREJET | Rejet PB | REJET |
| PBRETOUR | Retour PB | RETOUR |

**Key insight:** the ERP knows *zones* (15 locations), not *shelf positions* or *physical lots*. Nothing in the ERP tells an operator **where on the floor** a given lot sits. Our simulation maps these locations to the digital warehouse zones (receiving, inspection, QC, raw materials, finished goods, rejects, returns).

---

## 2. Current process (AS-IS)

Material arrival → receiving inspection → receiving office → quality control → raw-material storage → GPAO → manufacturing order → picking list → production supply.

- Entry slips, exit slips, transfer slips and picking lists are **on paper**.
- Physical inventory is performed about **once every six months**.
- Raw materials and finished products have separate storage areas.
- Products waiting for QC are marked with **white tape**.

---

## 3. Reported problems

| # | Reported issue | Consequence |
|---|---|---|
| 1 | Stock information reliability and **update delays** between paper and ERP | The ERP quantity can differ from physical stock |
| 2 | **Storage disorganization**, difficulty locating products | Time lost searching; unnecessary handling |
| 3 | New products sometimes placed **behind older ones** | FIFO is hard to respect physically |
| 4 | Overlap between storage areas or companies | Unclear ownership and location of goods |
| 5 | Some products stored **outdoors under black plastic** | Exposure risk; traceability and condition are harder to control |
| 6 | Finished and semi-finished products may be **mixed** | Risk of picking the wrong item |
| 7 | QC status shown by **white tape** only | Status is visual and can be lost or ignored |
| 8 | **A product awaiting QC was reportedly sent directly to a customer** (communication failure) | The most serious reported incident; the origin of our QC Gate |
| 9 | **Expired products** reportedly discovered during inventory without ERP flagging | Expiry is detected late, by chance |

---

## 4. Problem statement

> The company has an ERP and a FIFO policy, but the **physical flow is not digitally tied to the ERP in real time**. Movements, locations and QC status travel on paper and visual marks, so stock reliability, location, FIFO compliance, quality gating and expiry detection all depend on people remembering and communicating correctly.

**What is missing:** a lot-level digital identity (QR), a recorded location per lot, a **hard QC block** before dispatch, rule-based expiry alerts, and an audit trail of every movement.

---

## 5. How each problem maps to the solution

| Reported problem | Feature in the prototype | Rule enforced | Indicator |
|---|---|---|---|
| 1 Update delays | Digital movement on every transfer/pick | Every movement is recorded | Inventory accuracy, paper movements |
| 2 Hard to locate | Interactive map + search | Every lot has a location | Average location time |
| 3 FIFO | FIFO picking recommendation | Warn if a newer lot is picked first | FIFO violations |
| 4–6 Overlap / mixed | Distinct zones and categories | Lot belongs to one zone/shelf | Missing-location alerts |
| 7–8 QC / wrong dispatch | **QC Gate** | PENDING_QC, REJECTED, EXPIRED cannot be dispatched | QC compliance |
| 9 Expiry | Expiry alert engine | Expired = blocked; thresholds 30 / 7 days | Expiry detection |

---

## 6. Honest limits

- No quantified baseline was measured: KPIs show **"Baseline not yet measured"** until the company provides data.
- The prototype is **not connected to QAD**; the integration layer is simulated.
- QR scanning identifies a digital record; it does not physically verify the product.
- Demo data is simulated and labelled as such.

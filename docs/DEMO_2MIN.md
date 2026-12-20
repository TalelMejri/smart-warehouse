# LOGISPARK — 2-minute demo & quick test

Link: **https://test-8f6d7.web.app** (or https://smart-warehouse-liart.vercel.app — same data).
Accounts and passwords: `firebase-accounts.local.json` (never show it on screen).
Full, detailed plan: [TEST_PLAN.md](TEST_PLAN.md).

---

## 1. Get ready (3 minutes, before the audience arrives)

| # | Do | Check |
|---|---|---|
| 1 | **Laptop:** open the link, sign in as **supervisor@smartwarehouse.test**. | *Industrial overview* shows numbers. |
| 2 | Sidebar bottom → **Restore demo data** → confirm. ⚠️ This resets the shared data for every user — only do it before a demo. | Message *“Initial demonstration data restored.”* |
| 3 | **Phone:** open the link, sign in as **storekeeper1@smartwarehouse.test** → menu → **Inventory operations** → **Count & adjust**. | *Today's count plan — 0 / 10 counted.* |
| 4 | **Laptop:** open the link again (`https://test-8f6d7.web.app/#/`) — you stay signed in. | Landing page, 3D warehouse turns. |

---

## 2. The 2-minute demo

| Time | Do (exact clicks) | They see | Say |
|---|---|---|---|
| **0:00** | Landing page. Click **Open the app**. | 3D warehouse → overview with live numbers. | “Today Derbigum tracks stock on 4 kinds of paper slips. LOGISPARK gives every lot one digital record.” |
| **0:15** | Sidebar → **Warehouse map** → type `LOT-006` in the search box. | Position **RM-Z02-S02-P1** lights up; striped = waiting for QC, red = rejected. | “Finding a product took 30 minutes. Now: one search or one QR scan.” |
| **0:35** | Click the lit shelf → click **LOT-006** in the side panel (or scan its QR label with the phone camera). | Lot record: QR code, full history, **Expiry critical — 5 days left**. | “Each lot has its history: who received it, who released it, where it is.” |
| **0:50** | Top bar **Search** (Ctrl K) → `LOT-019` → open it. | Red panel **Customer dispatch: blocked — Pending QC**. | “The white tape becomes a rule: a lot waiting for QC cannot leave — the system blocks it.” |
| **1:05** | **Phone:** show today's count plan. Tap **LOT-006**, type `1200`, tap **Record count**. | 10 locations with the reason (*Expiring, Recount, Overdue, Random check*); result **Match**. | “No more six-monthly inventory: every day the app picks the 10 riskiest locations — about 20 minutes. The count is blind.” |
| **1:25** | **Laptop:** **Assistant** button → type `What is waiting for QC?` | The assistant lists the pending lots with links. | “Anyone can ask in English, French or Arabic.” |
| **1:40** | Sidebar → **Performance & KPIs**. | Record accuracy, 97 % of locations verified, QC compliance 100 %, FIFO, expired stock value. | “For the manager: every indicator is now measured, not estimated.” |
| **1:55** | (Optional) language → **العربية**, theme → dark. | Whole app switches to Arabic, right-to-left. | “Works on phones, tablets and PCs — install it from the link.” |

**Closing line (2:00):** *“From paper to scan: QC visible and enforced, products found in seconds, and a continuous inventory instead of twice a year.”*

---

## 3. Quick test — is everything working? (5 minutes)

Do it after step 1 and tick each line. If one fails, see *Part E* of [TEST_PLAN.md](TEST_PLAN.md).

| # | Who / where | Do | Expected | ✅/❌ |
|---|---|---|---|---|
| 1 | Any phone | Open the link. | Orange LOGISPARK logo while loading, then the landing page. | |
| 2 | Phone | Android/Chrome: menu → **Install app**. iPhone/Safari: Share → **Add to Home Screen**. | Orange box icon on the home screen; opens full screen. | |
| 3 | Supervisor | Sign in. | *Industrial overview* with 20 products, 37 lots on hand. | |
| 4 | Supervisor | **Warehouse map** → search `LOT-006`. | **RM-Z02-S02-P1** highlighted. | |
| 5 | Supervisor | Open `LOT-019`. | **Customer dispatch: blocked — Pending QC**. | |
| 6 | Supervisor | Open `LOT-008`. | **Production picking: blocked — Expired**. | |
| 7 | Supervisor | **Alerts**. | Expired lots LOT-008 and LOT-024 listed as critical. | |
| 8 | Storekeeper (phone) | **Count & adjust** → LOT-006 → `1200` → Record count. | **Match**; the plan shows 1 / 10 counted. | |
| 9 | QC inspector (`qc1@…`) | **QC gate** → LOT-019 → **Approve**. | Lot approved; LOT-019 page now says *dispatch allowed*. Storekeepers get a *put away* notification. | |
| 10 | Any | **Assistant** → `Where is LOT-006?` | Answer contains **RM-Z02-S02-P1**. | |
| 11 | Supervisor | **Performance & KPIs**. | Cards show values (accuracy, 180-day coverage, QC lead time…). | |
| 12 | Any | Language **Français / العربية**, theme **dark**. | Everything translated; Arabic right-to-left; dark mode readable. | |

**After testing:** supervisor → **Restore demo data**, so the demo starts from the same state (LOT-019 back in QC, count plan 0 / 10).

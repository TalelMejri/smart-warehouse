# Smart Warehouse — User guide

**For:** the warehouse team of Derbigum Africa (storekeepers, QC inspectors, production, shipping, supervisors).
The same guide is inside the app (**Help & guide**, in English, French and Arabic), and the **assistant** answers from it.

---

## 1. In one minute

Smart Warehouse replaces paper slips with **one digital record per lot**. Every lot has a QR label and a fixed location. The system checks the rules for you:

- A lot **waiting for QC, rejected or expired cannot be picked or shipped** (the white tape becomes a rule).
- Picking follows **FIFO** (oldest lot first); taking another lot needs a reason.
- Every day the app gives a **count plan of about 10 locations**, chosen by risk. Every location is checked at least every **180 days**: no more six-monthly full inventory.
- **Alerts** warn about expiry, low stock, long QC waits and stock differences.
- Every action is saved with **who, what, when, where and why** (audit trail).

Works on **phones, tablets and computers**. Install it like an app (section 3). Language: top bar or account menu. Light / dark theme: account menu.

---

## 2. Your daily work

### Storekeeper (`WH-xx`)
| When | What to do | Where |
|---|---|---|
| A delivery arrives | Receive it: product, quantity, delivery note, expiry → the lot goes to **QC quarantine**. Print and stick the QR label. | Inventory operations → **Receive** |
| Bell: "Put away" | Take the lot to the **suggested location** (zone by type and ABC class) and confirm. | Inventory operations → **To put away** |
| Every day (~20 min) | Follow **Today's count plan** in walking order. Count, type the quantity (the system quantity is hidden). | Inventory operations → **Count & adjust** |
| A count shows a difference | Another person must **recount**. You cannot recount your own difference. | Count & adjust |
| Rejected / expired lot | Return it to the supplier or scrap it (reason required). | Inventory operations → **Stock exit** |

### QC inspector (`QC-xx`)
| When | What to do | Where |
|---|---|---|
| Bell: "QC required" | Check the goods, then **Approve** or **Reject** (reason required). The storekeepers are told to put it away. | **QC gate** |
| Always | An expired lot cannot be approved. Only QC inspectors decide. | QC gate |

### Production (`PRD-xx`)
| When | What to do | Where |
|---|---|---|
| Production output | Receive the finished lot (it goes to QC quarantine). | Inventory operations → **Receive** |
| Manufacturing order | **Pick (FIFO)**: material, quantity, MO number. The oldest eligible lots are proposed. A different lot needs a reason. | Inventory operations → **Production picking** |
| Material reaches the line | Confirm the **supply**. | Production picking |

### Shipping (`SHP-xx`)
| When | What to do | Where |
|---|---|---|
| Bell: "Ready to ship" | A finished lot is stored and approved. | Notifications |
| Customer order | **Dispatch**: lot (or product), quantity, sales order. **BLOCKED** = the lot cannot leave; read the reason. | Inventory operations → **Stock exit** |

### Supervisor (`SUP-xx`)
| Task | Where |
|---|---|
| Start of day: stock, QC queue, expiries, alerts | **Industrial overview** |
| Measure performance: accuracy (target ≥ 95 %), 180-day coverage, QC lead time, FIFO adherence, expired value, root causes, team activity | **Performance & KPIs** |
| Approve confirmed stock differences: corrected quantity + **root cause** | **Count & adjust** |
| Change the count plan (locations per day, maximum days) | Count & adjust → **Settings** |
| Handle alerts, change thresholds | **Alerts** |
| Check any action (CSV export) | **Audit trail** |
| Create accounts, assign roles, deactivate (never delete), reset passwords | **Employees** |

**Everyone:** find a lot on the **Warehouse map**, **Scan QR** with the phone camera, see stock in **Products & lots**, search with **Ctrl K**.

---

## 3. Install the app on a phone or tablet

- **Android (Chrome):** open the app link → tap **Install the app** (banner, account menu or Help page).
- **iPhone / iPad (Safari):** open the link → **Share** → **Add to Home Screen** → **Add**.

The installed app opens full screen and still opens without network. Changes need the network to be saved. After an update, tap **Update** on the message.

---

## 4. The assistant (AI)

Bottom right of every screen. It is **free** (built-in, no account, works offline) and **read-only**: it never changes stock. All actions stay in the app, with their rules and audit trail. (An optional paid AI mode can be switched on by the administrator for free-form questions.)

| Use it to… | Example |
|---|---|
| Learn how to do something | "How do I recount a difference?" |
| Find live information | "Where is LOT-006?" · "What do I count today?" · "Which lots expire this week?" |
| Understand a decision | "Why can't LOT-019 be dispatched?" · "Why is this location on the count plan?" |
| Get a briefing (supervisor) | "What needs my attention today?" · "How is inventory accuracy over 90 days?" |

It replies in your language and gives links to the right page. Use lot numbers (LOT-006), product words (cement, membrane…) or the suggested questions. A new conversation starts at each sign-in.

---

## 5. Words used in the app

| Word | Meaning |
|---|---|
| Lot | A quantity of one product received together, with one QR label (LOT-001). LOT-001.1 = a picked part. |
| QC quarantine (QCQ) | Zone where every arrival waits for the quality decision. |
| FIFO | First in, first out: the oldest eligible lot is used first. |
| ABC class | Rotation of a finished product. A = fast (next to the dispatch door), C = slow. |
| Blind count | You count without seeing the system quantity. |
| Recount | A second person counts again a location with a difference. |
| Risk score | 0–1 = 0.25 movements + 0.25 past errors + 0.20 expiry + 0.15 value + 0.15 time since last check. |
| Striped / red / dark | Waiting for QC / rejected / expired. |

---

## 6. For the administrator (first installation)

1. Firebase: enable Email/Password sign-in; create Firestore.
2. `npx firebase login --reauth` → `npm run deploy:rules` → `npm run seed:firebase` (creates one account per role and the sample data; passwords in `firebase-accounts.local.json`, never commit it).
3. Deploy on Vercel; add the domain in Firebase → Authentication → Authorized domains.
4. The assistant works for free with no setting. Optional: `ANTHROPIC_API_KEY` in Vercel environment variables for the paid AI mode.
5. Give each employee their account; they change their password at first sign-in. Replace the sample data with real stock when ready.

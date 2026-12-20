# LOGISPARK
### From Paper-Based Operations to Intelligent Traceability
**Derbigum Africa · Industrial Technical Challenge**

A working warehouse management and traceability application in Derbigum Africa's brand (navy and orange, light and dark mode, English / French / Arabic): secure sign-in with roles, a live digital map, QR labels, receipt → QC → put-away → picking / dispatch with task notifications between roles, ABC slotting, a daily risk-based count plan, rule-based alerts, a complete audit trail, supervisor KPIs, an in-app user guide and an **AI assistant**. It installs on phones and tablets like a native app.

**→ User guide for every role: [docs/USER_GUIDE.md](docs/USER_GUIDE.md)** (the same guide is in the app: *Help & guide*). **→ Step-by-step test plan: [docs/TEST_PLAN.md](docs/TEST_PLAN.md).**

> **Data notice.** The database starts with a realistic **sample** dataset built on Derbigum Africa's product families (bituminous membranes, Ceracol tile adhesives, primer, mastic and their raw materials). Quantities, lots, suppliers and history are sample values: edit or delete them from the app or the Firebase console when real data is available.

![Landing page](docs/screenshots/landing.png)

| Warehouse map | Daily count plan | Performance & KPIs |
|---|---|---|
| ![Map](docs/screenshots/warehouse-map.png) | ![Count plan](docs/screenshots/count-plan.png) | ![KPIs](docs/screenshots/performance-kpis.png) |

| Phone, dark mode | Help in Arabic | Industrial overview |
|---|---|---|
| ![Phone](docs/screenshots/phone-count-dark.png) | ![Help AR](docs/screenshots/help-arabic.png) | ![Overview](docs/screenshots/overview.png) |

---

## 1. Quick start

Requirements: **Node.js 20.19+** (or 22.12+), npm, and **Java 11+** only for the local Firebase emulators.

```bash
npm install
npm run dev          # http://localhost:5173 — uses the Firebase project test-8f6d7
```

### First-time Firebase setup (once per project)
1. **Firebase console → Authentication → Sign-in method:** enable **Email/Password**.
2. **Firebase console → Firestore Database:** create the database (production mode, region of your choice).
3. **Deploy the security rules** (they are what enforces the roles on the server):
   ```bash
   npx firebase login
   npm run deploy:rules
   ```
4. **Create the initial accounts and load the sample data** (one command):
   ```bash
   npm run seed:firebase
   ```
   It creates one account per role, with the operator codes used in the sample history, and loads the sample dataset into Firestore:

   | Code | Role | Email |
   |---|---|---|
   | SUP-01 | Supervisor | `supervisor@smartwarehouse.test` |
   | WH-01, WH-02 | Storekeeper | `storekeeper1@…`, `storekeeper2@…` |
   | QC-01, QC-02 | QC inspector | `qc1@…`, `qc2@…` |
   | PRD-01 | Production | `production@…` |
   | SHP-01 | Shipping | `shipping@…` |

   Random passwords are printed and saved in `firebase-accounts.local.json` (git-ignored, never commit it). Each person changes theirs after the first sign-in (account menu → *Change password*); names are edited on the **Employees** page. Running it again keeps existing accounts and data; `npm run seed:firebase -- --force-data` replaces the warehouse data with the sample dataset; `-- --domain=company.com` uses another email domain. If the project already has a supervisor created from the app, pass its credentials with `SEED_SUPERVISOR_EMAIL` / `SEED_SUPERVISOR_PASSWORD`. `npm run seed:emulator` does the same against the local emulators.

   *Without the script:* open the app; while no account exists, the sign-in page shows **First-time setup** (the first account becomes the supervisor `SUP-01`, only once, enforced by the rules), then **Load initial data**, then create employees on the **Employees** page.

The Firebase web config is in `src/services/firebase.ts`; any value can be overridden with `VITE_FIREBASE_*` variables (see `.env.example`). The web config is public by design; access is protected by Authentication and `firestore.rules`.

### Commands

| Command | What it does |
|---|---|
| `npm run build` | Type-checks (tsc) and builds the static site into `dist/` |
| `npm run preview` | Serves the production build on http://localhost:4173 |
| `npm test` | 45 unit tests: business rules, ABC classification, roles, store flows, task notifications, count-plan formula, KPIs, assistant tools / endpoint security / conversation loop (Vitest) |
| `npm run test:rules` | 15 security-rules tests against the Firestore emulator (needs Java) |
| `npm run emulators` | Local Firebase Auth + Firestore emulators (no real data touched) |
| `npm run dev:emulator` / `build:emulator` | Run / build the app against the local emulators |
| `npm run deploy:rules` | Publish `firestore.rules` to the Firebase project |
| `npm run seed:firebase` | Create the initial accounts (one per role) and load the sample data into Firestore |
| `npm run seed:emulator` | Same, against the local emulators |
| `npm run assistant:check` | Checks the AI assistant key and model (no cost) |
| `npm run i18n:check` | Verifies that English, French and Arabic cover every translation key |
| `npm run e2e` | 34-check browser walkthrough, multi-user, against the emulators (see §7) |

---

### Assistant — free by default
The assistant button (bottom right, every role) works **without any key and at no cost**: a built-in assistant (`src/services/localAssistant.ts`) understands the usual questions in English, French and Arabic — lot / product / location codes and keywords for the count plan, expiry, QC queue, tasks, alerts, KPIs, FIFO order — and answers from the live data (the same read-only tools as the AI version) and from the user guide ("how do I…?"). It works offline. Tests ask every suggested question of every role in the three languages.

**Optional AI mode (paid, free-form questions):** set `ANTHROPIC_API_KEY` (local `.env.local` + `npm run assistant:check`; Vercel → Environment Variables → redeploy). The endpoint `api/assistant.ts` (`server/assistant.ts`) keeps the key server-side, accepts only signed-in active employees and limits each user to 40 requests / 10 minutes. Without a key, or if the AI is unreachable or busy, the app falls back to the free assistant automatically. `VITE_ASSISTANT_MODE=free` disables the AI call entirely.

### Install on phones and tablets (PWA)
Served over HTTPS (Vercel), the app is installable: Android/Chrome shows **Install the app** (banner, account menu, Help page); iPhone/iPad: Safari → Share → *Add to Home Screen* (steps shown in the app). A service worker (`public/service-worker.js`) opens the app without network and offers **Update** when a new version is deployed; Firebase traffic is never cached.

## 2. Roles

Each employee signs in with their own account; their **operator code** (prefix = role) is recorded in every event. Each role only sees its own pages; everyone sees the **warehouse map, Scan QR, and Products & lots**.

| Role | Code | Works on |
|---|---|---|
| **Supervisor** | `SUP-xx` | Everything: dashboards, alerts, audit trail, **employees & roles**, stock adjustments (with root cause), count-plan settings, performance & KPIs |
| **Storekeeper** | `WH-xx` | Receive deliveries, **put lots away after QC**, transfer, **daily count plan** (blind counts, recounts), return / scrap rejected lots, labels |
| **QC inspector** | `QC-xx` | QC decisions (approve / reject) on lots in quarantine |
| **Production** | `PRD-xx` | Declare production output, move raw materials, FIFO picking for production, confirm supply |
| **Shipping** | `SHP-xx` | Move finished goods, dispatch to customers (QC gate + FIFO) |

**Workflow and notifications (live, across users):**
receipt → **QC quarantine** → *QC inspectors notified* → QC decision → *storekeepers notified* to put the lot away (approved → raw materials or finished goods zone **A/B/C**, rejected → returns) → for finished goods, *shipping notified* that the lot is ready for dispatch. Tasks close automatically when the work is done; the bell in the top bar shows the open tasks of your role.

**Security.** Roles are enforced three times: hidden in the menu, refused by the store, and **refused by the server** (`firestore.rules`): only supervisors manage accounts; only QC inspectors decide, under their own code; stock can only decrease outside a supervisor adjustment; the audit trail is append-only and nobody can write an event under someone else's code; a deactivated account loses all access immediately. Two users can never silently overwrite each other (every change is a transaction checked against the current revision).

---

## 3. What is implemented

| Module | Page | Highlights |
|---|---|---|
| Landing | `/` | One-section hero co-branded with Derbigum Africa, live preview of the warehouse |
| Sign-in | `/login` | Email/password, first-supervisor setup, change password, password-reset email |
| Industrial overview | `/overview` | Stock per unit, awaiting QC, expiring, expired, critical alerts, occupancy, 5 charts |
| Warehouse map | `/map` | **7 zones**: QC quarantine, raw materials, production picking, returns, **finished goods A / B / C** (A next to the dispatch door); search, move with placement rules |
| ABC slotting | `/abc` | Pareto table and chart (12-month picks: ERP history + dispatches in the app), A ≤ 80 %, B ≤ 95 %, C rest, new products in B; relocation suggestions |
| Products & lot traceability | `/products`, `/lots/:id` | Full lot record, QR code, ABC class, stage progress, complete timeline, live exit-gate status |
| QR | `/scan`, `/labels` | Camera scanning, photo decoding, manual ID; printable labels, PNG download |
| Inventory | `/inventory` | Tabs by role: **to put away**, stock, receive, register product, transfer, FIFO picking, dispatch / return / scrap, **count & adjust (risk-based daily count plan)** |
| QC gate | `/quality` | Six enforced rules, QC queue, approve / reject (QC role), dispatch gate, blocked lots |
| Alerts | `/alerts` | 8 rule-based alert types, severities, actions, resolution, thresholds |
| Audit trail | `/audit` | Every event with operator, before/after, reason; filters; CSV export |
| Employees | `/employees` | Create accounts, assign / change roles, deactivate, password reset |
| Help & guide | `/help` | Role-based user guide, glossary, FAQ (EN/FR/AR); same content the assistant answers from |
| AI assistant | every page | Read-only Q&A on the guide and live data, role-aware suggestions, links to the right page |
| Performance & KPIs | `/impact` | Supervisor dashboard from recorded data (30 / 90 / 365 days): record accuracy, 180-day count coverage, today's plan, open discrepancies, QC lead time, QC compliance, FIFO adherence, expired stock; counts per week, hit rate risk-based vs random, root-cause Pareto, stock at risk (TND), team activity |
| AS-IS vs TO-BE, Rationale | `/process`, `/rationale` | Presentation material, reachable from the landing page (not in the menu) |
| Languages & themes | everywhere | English, French, Arabic with full RTL; light / dark / system theme (account menu); Derbigum brand colours and Poppins titles |

### Business rules (src/rules)
- **QC gate:** pending, rejected and expired lots cannot be picked or dispatched. Dispatch is for finished goods; production picking for raw materials and packaging.
- **QC decisions:** QC-inspector role only; expired lots cannot be approved; rejection needs a reason.
- **Hard rules then ABC:** a location must accept the lot's category and QC status (pending → quarantine, rejected/expired → returns); among the allowed locations, finished goods go to the zone of their ABC class, with overflow B→C→A, C→B→A.
- **FIFO**, **quantities**, **expiry auto-flag**, **alerts**: as before (see docs/ENGINEERING_RATIONALE.md).
- **Risk-based cycle counting** (`src/rules/countPlan.ts`, no AI — a weighted formula): every occupied location gets a daily score
  `risk = 0.25·movements + 0.25·past discrepancies + 0.20·expiry + 0.15·stock value + 0.15·time since last check` (each factor 0–1).
  The daily plan (10 locations by default) lists **mandatory** locations first — *recount* of a difference, *overdue* (not verified for 180 days: replaces the six-monthly full inventory), *expiring* within 30 days — then the highest scores, plus one random check, in walking order.
  Counts are **blind** (system quantity hidden). A difference must be **recounted by another operator**: a match clears it as a counting error, a confirmed difference waits for a **supervisor adjustment with a root cause** (Pareto on the KPI page). Weights and limits are starting values to validate with the supply-chain team; capacity and maximum interval are supervisor settings.

---

## 4. Architecture

```
src/
├─ models/types.ts          Domain model (Product, Lot, Event, Alert, Notification, UserProfile…)
├─ auth/roles.ts            Roles, operator codes, permissions, pages per role
├─ data/layout.ts           Zones (incl. FGA/FGB/FGC), shelves, placement rules
├─ data/seed.ts             Initial dataset (Derbigum product families, sample quantities)
├─ rules/                   Pure business rules: stock & QC gate & FIFO & placement, ABC, alerts, count plan, KPIs
├─ services/
│  ├─ firebase.ts           Firebase app, Auth, Firestore (emulator mode)
│  ├─ session.ts            Sign-in, employee profile, first-supervisor setup
│  ├─ sync.ts               Firestore ⇄ store: live listeners + transactional writes with revision check
│  ├─ employees.ts          Account management (supervisor)
│  ├─ pwa.ts                Install prompt, service worker, update banner
│  ├─ assistant.ts          Assistant conversation loop (streaming, tool round trips)
│  └─ assistantTools.ts     The assistant's read-only tools, run in the browser
├─ content/guide.ts         User guide per role (EN/FR/AR) — Help page + assistant knowledge
├─ stores/warehouse.ts      Every operation: role check → rules → state → audit event → notifications
├─ stores/theme.ts          Light / dark / system theme
├─ components/, pages/      React UI (shadcn/ui); components/landing/WarehouseScene.tsx = 3D hero (three.js)
server/assistant.ts         Assistant endpoint (auth, rate limit, Claude API streaming) — shared by Vercel and `npm run dev`
api/assistant.ts            Vercel Function wrapper
firestore.rules             Server-side security rules
firestore-tests/            Security-rules tests (emulator)
```

**Firestore collections:** `users`, `products`, `lots`, `events`, `alerts`, `counts`, `notifications`, `meta/state` (settings, ID counters, revision), `meta/bootstrap`.

**Editing the data.** Any document can be edited or deleted in the Firebase console (Firestore Database). To start again from the sample dataset, the supervisor uses *Restore demo data* (replaces all warehouse data for everyone; employee accounts are kept).

### Initial dataset
20 products (8 raw materials, 2 packaging, 10 finished goods) · 37 lots + 3 sub-lots · 7 zones · 82 pallet positions · ~150 audit events · 45 days of cycle counts (matches, a counting error cleared by a recount, three adjusted differences with root causes, one open difference awaiting its recount) · sample unit costs in TND · open tasks for QC, storekeepers and shipping. Finished goods carry a 12-month rotation history that gives 4 references in class A (≈ 78 % of picks), 3 in B and 3 in C; one A-class lot is stored in zone C to show a relocation suggestion. `LOT-001` reproduces the reference record of the brief (500 kg, received 2026-10-01, expiry 2027-10-01, `RM-Z01-S03`).

---

## 5. Deployment

**Live app: https://test-8f6d7.web.app** (Firebase Hosting). Publish a new version with:
```bash
npm run deploy   # = build (mode "hosting": free assistant, QR labels → the live URL) + firebase deploy (hosting + firestore rules)
```
`firebase.json` sets the cache headers (index, service worker and manifest never cached; hashed assets cached for a year), so every deployment reaches the users at once; the installed app shows **Update**.

**Second live copy: https://smart-warehouse-liart.vercel.app** (Vercel, same Firebase data and accounts). It also hosts the AI assistant's server function (`api/assistant.ts`). Publish a new version with:
```bash
npm run deploy:vercel   # = npx vercel deploy --prod --yes (Vercel builds with `npm run build`, output dist — see vercel.json)
```
Already set up: Vercel project `smart-warehouse`, environment variable `VITE_PUBLIC_URL=https://smart-warehouse-liart.vercel.app/` (QR labels), and the domain added in **Firebase console → Authentication → Settings → Authorized domains** (any new domain must be added there or sign-in fails).
To switch on the paid AI mode there: Vercel → project → Settings → Environment Variables → add `ANTHROPIC_API_KEY` (Production), then `npm run deploy:vercel`. Without the key the function answers `not_configured` and the app stays in free mode.

## 6. QR codes

Open **QR labels** (`/labels`), choose lot or product labels, print (two per row on A4) or download PNGs. Any phone camera opens the record URL; the in-app scanner needs HTTPS or localhost. A scan identifies the **digital record**; it does not physically verify the goods.

## 7. Testing

- `npm test` — unit tests (dataset, QC gate, FIFO, placement, ABC classes and slotting, roles, store flows, notifications).
- `npm run test:rules` — security rules attacked directly through the emulator.
- `npm run e2e` — terminal 1 `npm run emulators`, terminal 2 `npm run build:emulator && npm run preview`, then install Playwright once (`npm i -D playwright && npx playwright install chromium`) and run. Covers first-supervisor setup, data loading, menu without the removed pages, QC gate, count plan with blind count and recount, two-operator difference → supervisor adjustment, KPI page, map, receipt, picking, ABC, employees, role-restricted menus and pages, live notifications QC → storekeeper → shipping across three browsers, landing light/dark and Arabic RTL.

## 8. Limitations


- Business rules run in the browser and are protected server-side by the security rules (roles, QC decisions, stock decreases, append-only audit); a fully server-side engine (Cloud Functions) would be the next step for production at scale.
- Capacity is modelled as pallet positions, not weight or volume. KPIs are application values; no company baseline exists yet.

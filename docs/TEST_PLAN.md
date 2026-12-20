# LOGISPARK — Complete test & demo script

**For:** the person who validates the app and presents it to Derbigum Africa (CEO, supply-chain manager, IT).
Follow it top to bottom once as a **test** (tick ✅ / ❌ in the last column), then use the same scenes as the **demo**: each scene says what to click, what must happen, and one sentence to say.

**Short on time?** The 2-minute demo and the 5-minute quick test are in [DEMO_2MIN.md](DEMO_2MIN.md).

Contents
- [Part A — Set up (once)](#part-a--set-up-once)
- [Part B — Before each demo (10 minutes)](#part-b--before-each-demo-10-minutes)
- [Part C — The full demo, scene by scene](#part-c--the-full-demo-scene-by-scene) (≈ 45 min complete, ≈ 15 min short version)
- [Part D — Complete feature checklist](#part-d--complete-feature-checklist)
- [Part E — If something goes wrong](#part-e--if-something-goes-wrong)
- [Part F — After the demo](#part-f--after-the-demo)

---

## Part A — Set up (once)

### A1. Firebase (database and sign-in)
1. Open https://console.firebase.google.com → project **test-8f6d7** (or Derbigum's own project).
2. **Build → Authentication → Sign-in method → Email/Password → Enable → Save.**
3. **Build → Firestore Database → Create database** (production mode, a region close to Tunisia/Morocco, e.g. `europe-west1`) — skip if it exists.
4. On your computer, in the project folder:
   ```bash
   npm install
   npx firebase login --reauth        # opens the browser: sign in with the Google account that owns the project
   npm run deploy:rules               # publishes the security rules (roles are enforced by the server)
   npm run seed:firebase              # creates the 7 accounts + the sample data
   ```
5. The last command prints a table of accounts and passwords and saves it in `firebase-accounts.local.json` (keep it private, never commit it).

| Code | Role | Email | Use it for |
|---|---|---|---|
| SUP-01 | Supervisor | `supervisor@smartwarehouse.test` | Overview, KPIs, alerts, adjustments, employees |
| WH-01 | Storekeeper | `storekeeper1@smartwarehouse.test` | Receive, put away, count |
| WH-02 | Storekeeper | `storekeeper2@smartwarehouse.test` | Second person for recounts |
| QC-01 | QC inspector | `qc1@smartwarehouse.test` | QC decisions |
| QC-02 | QC inspector | `qc2@smartwarehouse.test` | (spare) |
| PRD-01 | Production | `production@smartwarehouse.test` | Production picking |
| SHP-01 | Shipping | `shipping@smartwarehouse.test` | Dispatch |

### A2. The assistant — free by default (nothing to do)
The assistant works **without any key and without any cost** in **free mode**: a built-in assistant that understands the usual questions in English, French and Arabic (lots, products, locations, count plan, expiry, QC queue, tasks, alerts, KPIs, "how do I…?") and answers from the live data and the user guide. It even works offline. The panel shows the badge **Free mode**.

Optional — **AI mode** (paid, free-form questions): only if the company wants it later.
1. https://console.anthropic.com → Settings → Billing (credits) → API keys → Create key (`sk-ant-…`).
2. Local: file `.env.local` next to `package.json` with `ANTHROPIC_API_KEY=sk-ant-…` → `npm run assistant:check` → restart `npm run dev`.
3. Vercel: Settings → Environment Variables → `ANTHROPIC_API_KEY` → Redeploy.
The panel then shows **AI mode**. If the key is removed, the credits run out or the network fails, the app falls back to free mode by itself.
To never call the AI at all, set `VITE_ASSISTANT_MODE=free` (build-time variable).

### A3. Online link (any device)
The app is published on **https://test-8f6d7.web.app** (Firebase Hosting, HTTPS) — open it on any phone, tablet or computer; install it from there.
To publish a new version after changes:
```bash
npx firebase login          # once per computer (already done on the development PC)
npm run deploy              # builds and publishes the app + the security rules
```
Then reopen the app (or tap **Update** in the installed app). Sign-in works there without any extra setting (the domain belongs to the Firebase project).
Second link, same data and accounts: **https://smart-warehouse-liart.vercel.app** (Vercel). Publish a new version there with `npm run deploy:vercel` (`npx vercel login` once per computer — already done on the development PC).
To use the paid AI mode on the Vercel link: Vercel → project `smart-warehouse` → Settings → Environment Variables → add `ANTHROPIC_API_KEY` (Production) → `npm run deploy:vercel`. The assistant badge then shows **AI**.

### A4. Automatic checks (developer, optional)
```bash
npm test                 # 45 unit tests (rules, count plan, KPIs, assistant)
npm run test:rules       # 15 security-rule tests (needs Java)
npm run i18n:check       # every text exists in English, French and Arabic
npm run e2e              # 34-step browser walkthrough (see README §7)
```

---

## Part B — Before each demo (10 minutes)

| # | Do | ✅ |
|---|---|---|
| B1 | Sign in as **supervisor** → sidebar bottom → **Restore demo data** → confirm (fresh, consistent data for today) | |
| B2 | Laptop: two browser windows side by side — window 1 normal (supervisor), window 2 **private/incognito** (other roles) | |
| B3 | Phone: open the Vercel URL, sign in as **storekeeper1** (for the count plan and the install) | |
| B4 | Print 3 QR labels: QR labels → Lot labels → print **LOT-001**, **LOT-019**, **LOT-008**; stick them on 3 boxes | |
| B5 | Choose the language of the audience (top bar) and the theme (light is best on a projector) | |
| B6 | Ask the assistant one question to wake it up ("Where is LOT-006?") | |
| B7 | Close other tabs; zoom the browser to 110 % on a projector | |

**Short version (15 min):** scenes 1, 3, 5, 6, 9, 10, 13, 15.

---

## Part C — The full demo, scene by scene

Each scene: **Who** signs in · **Steps** · **You must see** · **Say**.

### Scene 1 — The landing page (1 min)
- **Who:** nobody (signed out). Open the site.
- **Steps:**
  1. Show the 3D warehouse: the orange beam scans the racks, pallets light up with a QR tag, a forklift drives.
  2. Click the **sun/moon** button: light ↔ dark; the 3D scene changes too.
  3. Switch the language to **Français**, then **العربية** (right-to-left), back to your language.
  4. Click **Open the app**.
- **You must see:** title, 4 cards (Quality gate, QR traceability, Daily count plan, AI assistant), no errors.
- **Say:** "One digital record for every lot — from paper slips to traceability, in three languages, on any device."

### Scene 2 — Sign-in, roles and security (2 min)
- **Steps:**
  1. Type a wrong password → error message.
  2. Sign in as **storekeeper1** → you land on **To put away**; the menu has no Alerts, no QC gate, no Employees.
  3. In the address bar type `…/#/alerts` → **"Not available for your role"**.
  4. Sign out; sign in as **supervisor** → **Industrial overview**, full menu.
- **Say:** "Each person sees only their work. The server checks the role on every operation — hiding a button is not the security, the database rules are."

### Scene 3 — Industrial overview (2 min) · supervisor
- **Steps:** Point at the cards: lots on hand, total stock per unit, **Awaiting QC 4**, **Expiring soon**, **Expired 2**, critical alerts. Scroll to the charts (occupancy by zone, QC status, categories, daily movements, expiry).
- **You must see:** numbers consistent with the data; charts readable in light and dark.
- **Say:** "This is the morning view of the supervisor: everything that needs attention, live."

### Scene 4 — Find a product: map, search, QR (3 min)
- **Who:** supervisor (or any role).
- **Steps:**
  1. **Warehouse map** → type `LOT-006` → Enter → the position **RM-Z02-S02-P1** is highlighted.
  2. Click the shelf → side panel: the lots on it, status, quantity.
  3. **Ctrl K** (or Search) → type `membrane` → products and lots appear → open **PF-2026-001**.
  4. **Scan QR** → on the phone, scan the **LOT-001** label (or "Recent lots — open without the camera" → LOT-001).
  5. The **lot record** opens: identity, QC decision, location, and the **timeline** (receipt, QC, put-away, transfer, pick, supply).
- **Say:** "Today a misplaced product takes about 30 minutes to find. Here it is one search or one scan."

### Scene 5 — The QC gate: the reported incident becomes impossible (3 min)
- **Who:** shipping (window 2).
- **Steps:**
  1. **Inventory operations → Stock exit → Customer dispatch** → lot **LOT-019** (Ceracol C2, waiting for QC) → quantity 10 → **Dispatch**.
  2. → **BLOCKED!** "Quality approval required before dispatch" + the recommended action.
  3. (Supervisor window) **Audit trail** → the blocked attempt is recorded with SHP-01 and the time.
- **You must see:** the dispatch refused, stock unchanged.
- **Say:** "This is exactly the incident observed on site: a product waiting for QC sent to a customer. With the app it cannot happen — and the attempt is traced."

### Scene 6 — Quality decision and live notifications (3 min)
- **Who:** qc1 (window 2) + storekeeper1 (phone) + shipping.
- **Steps:**
  1. qc1 → **QC gate**: the queue (LOT-019, LOT-021, LOT-030, LOT-031) with waiting time; the bell shows "QC required".
  2. **Approve LOT-019** (optional note).
  3. On the phone (storekeeper1): the bell shows a **new "Put away" task** within seconds — no reload.
  4. Back to shipping → dispatch **LOT-019**? Still in quarantine — it must be put away first (Scene 7). Instead dispatch **LOT-018** (ready to ship) → **DISPATCH APPROVED**.
  5. Optional: qc1 rejects **LOT-031** with a reason → storekeepers get a "Return" task.
- **Say:** "The white tape becomes a status in the system. Each decision is signed with the inspector's code, and the next person is notified immediately."

### Scene 7 — Put away by rules and ABC (2 min)
- **Who:** storekeeper1.
- **Steps:**
  1. **To put away** → LOT-037 (Ceracol C1, approved) → suggested location **FGA-Z01-S03-P2** (zone A because it is a fast-moving product).
  2. **Put away** → the lot moves; the map shows it.
  3. Do the same for LOT-019 (approved in Scene 6).
  4. Try **Transfer** of a lot to an occupied position or to a wrong zone → refused with the reason.
- **Say:** "The app proposes the best free place: raw materials to their zone, finished goods by rotation — A next to the dispatch door."

### Scene 8 — Receive a delivery (2 min)
- **Who:** storekeeper1.
- **Steps:**
  1. **Receive** → product **MP-2026-003 Ciment gris** → quantity **75** → delivery note `BL-26-1100` → expiry proposed automatically → **Register receipt**.
  2. A new lot number (LOT-038…) in **QC quarantine**, with a **Print QR label** button.
  3. Try quantity **-5** → "Enter a quantity greater than zero."
- **You must see:** qc1's bell shows "QC required" for the new lot.
- **Say:** "Receipt replaces the entry slip: the lot exists digitally from the first minute, already blocked until QC."

### Scene 9 — FIFO picking for production (3 min)
- **Who:** production.
- **Steps:**
  1. **Production picking** → material **MP-2026-001 Polymère SBS** → quantity 50 → MO `OF-2026-0500`.
  2. The FIFO table proposes the oldest eligible lot (**LOT-002**, then LOT-001); LOT-030 is excluded (pending QC).
  3. Choose **LOT-003** (newer) → **FIFO warning**: recommended LOT-002.
  4. Click **Follow FIFO recommendation** → picked from LOT-002 → a staged sub-lot appears in the picking zone.
  5. Staged list → **Confirm supply** of **LOT-002.1** → supplied to the line.
  6. Try quantity **999** → "Not enough eligible stock".
- **Say:** "FIFO is no longer a memory exercise. An exception stays possible, but it needs a reason and the supervisor sees it."

### Scene 10 — The daily count plan (the six-monthly inventory replaced) (5 min)
- **Who:** storekeeper1 on the **phone**, storekeeper2 in window 2, supervisor.
- **Steps:**
  1. storekeeper1 → **Count & adjust** → **Today's count plan**: 10 locations in walking order with a reason: **Recount** (LOT-013), **Overdue** (LOT-024, not checked for 180 days), **Expiring** (LOT-006, LOT-011), **High risk**, one **Random check**.
  2. Tap **LOT-006** → "**Why count RM-Z02-S02-P1?**": 5 factors × weights = score (expiry 1.00 → 0.20 points…).
  3. Count it: type **1200** (the real quantity) → **"Count matches the system"** → it moves to "Counted today". The system quantity was hidden until now (**blind count**).
  4. Tap **LOT-013** (Recount: storekeeper2 found 4,850 instead of 5,000) → type **5000** → **"Recount matches the system"**: it was a counting error, the alert closes by itself.
  5. Tap **LOT-015** → type **55** (wrong on purpose) → **"Difference found"**, alert raised.
  6. Select LOT-015 again → "**The recount must be done by another operator**".
  7. storekeeper2 (window 2) → LOT-015 → type **55** → **"Difference confirmed by the recount"**.
  8. Supervisor → **Count & adjust** → "Waiting for your adjustment" → LOT-015 → corrected quantity 55 → root cause **Missed scan** → **Apply adjustment**.
  9. Supervisor → **Settings** (in the plan) → locations per day 15 → Save → the plan shows 15.
- **You must see:** each step's message; the Audit trail shows the counts and the adjustment with before/after and cause.
- **Say:** "Instead of counting everything twice a year, the app tells the team every morning which 10 locations to count — the risky ones first — about 20 minutes a day. Two people must agree before any correction, and the supervisor approves with the root cause."

### Scene 11 — Alerts (2 min) · supervisor
- **Steps:**
  1. **Alerts**: expired (LOT-008, LOT-024), expiring (LOT-006, LOT-011), low stock (4 products), missing location (LOT-014, stored outdoors), pending QC, rejected, FIFO override, stock discrepancy — each with the recommended action.
  2. Resolve **LOT-014 missing location** (stored outdoors): **Inventory operations → Transfer** → LOT-014 → shelf **RM-Z01-S01**, position **2** → move → the alert closes by itself.
  3. Change a threshold: expiry warning **30 → 60** days → Save → **LOT-007** (cement, expires in 60 days) now appears as expiring.
- **Say:** "Simple, explainable rules — not black boxes. Expired stock is flagged the day it expires, not at the next inventory."

### Scene 12 — Rejected and expired stock (2 min) · storekeeper1
- **Steps:**
  1. **To put away** → **LOT-029** (rejected APP polymer) → suggested **returns zone** → put away.
  2. **Stock exit → Return to supplier** → LOT-028 (rejected white-spirit) → confirm.
  3. **Stock exit → Scrap** → **LOT-008** (expired) → reason "Expired 2026-11-27" → confirm.
- **Say:** "Rejected and expired lots are isolated, then returned or scrapped — with a reason and an operator."

### Scene 13 — Performance & KPIs (3 min) · supervisor
- **Steps:**
  1. **Performance & KPIs** → period **90 days**.
  2. Cards: **Inventory record accuracy** (target ≥ 95 %), **Locations verified within 180 days**, **Today's count plan**, **Open discrepancies**, **QC lead time**, **QC compliance** (100 %), **FIFO adherence**, **Expired lots on hand** with their value in TND — each with "On target / Watch / Act now".
  3. **Counted locations per week**, **Hit rate by selection method** (risk-based vs random), **Root causes of adjustments** (Pareto: the cause from Scene 10 appears), **Stock at risk**, **Team activity** per operator.
  4. Switch to 30 / 365 days.
- **Say:** "Every figure is calculated from the records — and the hit-rate table proves whether the risk-based plan finds more errors than random checks."

### Scene 14 — Audit trail, ABC, labels, employees (3 min) · supervisor
- **Steps:**
  1. **Audit trail** → search **LOT-019** → the full story (receipt, blocked dispatch, QC approval, put-away) → **Export CSV**.
  2. **ABC slotting** → Pareto of 12-month picks → A/B/C → **relocation suggestion LOT-033** (A-class membrane stored in zone C).
  3. **QR labels** → lot labels → print / download PNG.
  4. **Employees** → **Add employee** (name, email, role Shipping, password) → code **SHP-02** created → change a role → **Deactivate** → that person is locked out immediately.
- **Say:** "Nothing is erased: who, what, when, where and why — for audits and ISO 9001 traceability."

### Scene 15 — The assistant (4 min)
- **Who:** any role. Works in **free mode** (no key, no cost); with a key (Part A2) it switches to AI mode.
- **Steps:** click **Assistant** (bottom right) and ask:
  1. storekeeper1: "**What do I have to count today?**" → the list with reasons, chip "Count plan", link to Count & adjust.
  2. "**Where is LOT-006?**" → **RM-Z02-S02-P1** + links to the lot and the map.
  3. shipping: "**Can LOT-021 be dispatched? Why not?**" → no, pending QC; what to do.
  4. supervisor: "**Give me today's briefing: what needs my attention?**" → expired/expiring lots, discrepancies, QC queue, KPIs.
  5. In French: "**Quels lots périment dans les 30 jours et quelle est leur valeur ?**" → answer in French with values in TND.
  6. "**How do I receive a delivery?**" → the steps from the guide + an "Open" link.
  7. qc1: "**Show me the KPIs**" → the day's summary, and "The detailed KPIs are reserved for supervisors".
  8. Click a link in an answer → the right page opens.
  9. In Arabic: "**أين LOT-006؟**" → the location, in Arabic.
- **Say:** "The assistant answers from the user guide and the live data the person is allowed to see. It never changes stock — people do, under the rules."

### Scene 16 — Phone: install and use (3 min)
- **Steps:**
  1. Android/Chrome: open the Vercel URL → after a few seconds **"Install LOGISPARK"** → Install (or Account menu → Install the app). iPhone/Safari: Account menu → Install the app → follow Share → Add to Home Screen.
  2. Open the app from the **hippo icon**: full screen, navy status bar.
  3. Menu (☰) → navigation drawer; account menu → language and theme.
  4. Count plan as **cards**; tap one → the count form scrolls into view.
  5. Turn on **airplane mode** → reopen the app → it opens (saving needs the network again).
- **Say:** "No special hardware: the phones of the team are the scanners."

### Scene 17 — Help & guide (1 min)
- **Steps:** menu → **Help & guide** → "My role" / "All roles", contents, glossary, FAQ → switch to Arabic.
- **Say:** "The guide is in the app, per role, in three languages — the assistant answers from the same guide."

---

## Part D — Complete feature checklist

| Area | Check | Expected | ✅ |
|---|---|---|---|
| Preloader | open the app on a slow connection (or phone 3G): branded screen (hippo, scan line, progress bar) in light/dark, then a smooth fade into the app; page changes show a thin orange bar at the top; with no network for 15 s → "Taking longer than usual… Reload" | no blank white screen at any moment | |
| Landing | theme toggle, 3 languages, phone width, no disclaimer text | works, no horizontal scroll | |
| Sign-in | wrong password / deactivated account | refused with a clear message | |
| Account | change password, theme, language (phone), sign out | applied and remembered | |
| Roles | each role's home page and menu (Scene 2) | only its own pages | |
| Overview | cards + 5 charts, light & dark | consistent values | |
| Map | search, shelf panel, move with placement rules | wrong zone / occupied refused | |
| Scan | camera (HTTPS), photo upload, typed ID, recent lots | lot record opens | |
| Products | list, filters, product page with FIFO lots, unit cost | correct | |
| Lot record | timeline, gate status, QR, links | complete history | |
| Receive | valid / invalid quantity, expired product refused | lot in QC quarantine | |
| QC gate | approve, reject (reason required), expired cannot be approved, supervisor cannot decide | rules enforced | |
| Put away | suggested location by zone/ABC; returns zone for rejected | lot stored | |
| Transfer | allowed / refused moves | rules enforced | |
| Picking | FIFO table, warning, override with reason, over-quantity, supply | sub-lot staged then consumed | |
| Exit | dispatch gate, FIFO for dispatch, return, scrap | blocked when not allowed | |
| Count plan | mandatory first, blind count, recount by another person, cleared vs confirmed, supervisor adjustment with cause, settings | as Scene 10 | |
| Alerts | 8 types, resolve with note, thresholds | recalculated | |
| KPIs | 30/90/365, statuses, charts, team table | from records | |
| Audit | filters, CSV export | every action | |
| ABC | Pareto, classes, relocation suggestion | LOT-033 | |
| Labels | lot / product labels, print, PNG | white labels, scannable | |
| Employees | add, role change (new code), deactivate, password reset email | applied immediately | |
| Notifications | bell per role, live, mark read, tasks close when done | live across users | |
| Assistant | 9 questions of Scene 15 in free mode (EN/FR/AR), new conversation per user, "Free mode" badge | as described | |
| PWA | install Android / iOS steps, offline open, update banner | works on HTTPS | |
| Help | per role / all roles, glossary, FAQ, 3 languages | complete | |
| i18n | every screen in FR and AR, Arabic right-to-left, codes left-to-right | no English left | |
| Themes | every screen light & dark | readable | |
| Responsive | phone 390 px, tablet, desktop | no page-wide horizontal scroll | |

---

## Part E — If something goes wrong

| Symptom | Cause | Fix |
|---|---|---|
| The assistant shows **Free mode** | no `ANTHROPIC_API_KEY` (normal: free mode is the default) | nothing to do — or add a key for AI mode (A2) |
| The assistant answers "I did not understand" | the free assistant recognises the usual questions only | use a lot number (LOT-006), a product (cement…) or one of the suggested questions |
| `npm run assistant:check` → "key was refused" | wrong or deleted key | create a new key; copy it without spaces |
| Assistant → "busy" / "too many questions" | Anthropic rate limit or the app's 40 questions / 10 min per user | wait a minute |
| "Missing or insufficient permissions" | security rules not deployed / old account | `npm run deploy:rules`; check the user is active in Employees |
| Sign-in works locally but not online | domain not authorized | Firebase → Authentication → Settings → Authorized domains |
| No "Install" button on the phone | not HTTPS, already installed, or iPhone | use the Vercel URL; on iPhone use Share → Add to Home Screen |
| Camera does not open in Scan QR | camera needs HTTPS and permission | use the Vercel URL, allow the camera, or type the lot ID |
| Data looks different from this script | data changed since the last reset | supervisor → **Restore demo data** (Part B1) |
| Old version after a deployment | the installed app keeps the previous version until reload | tap **Update** on the message, or close and reopen the app |

---

## Part F — After the demo

1. Supervisor → **Restore demo data** (sidebar) to reset everything for the next demo — or `npm run seed:firebase -- --force-data`.
2. To go live with real stock: delete the sample products/lots from the Firebase console (or replace them), set the real **unit costs**, create the real employee accounts, and deactivate the sample ones.
3. Keep `firebase-accounts.local.json` and the API key private; rotate the API key if it was shown on screen.

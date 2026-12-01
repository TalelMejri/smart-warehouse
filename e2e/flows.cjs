// End-to-end walkthrough against the local Firebase emulators (nothing touches the real project).
//   terminal 1: npm run emulators
//   terminal 2: npm run build:emulator && npm run preview
//   terminal 3: npm i -D playwright && npx playwright install chromium && npm run e2e
const { chromium } = require('playwright')

const PROJECT = 'demo-smart-warehouse'
const B = (process.env.BASE_URL || 'http://localhost:4173/') + '#'
const PW = 'Derbigum2026'
let failures = 0
const check = (c, m) => {
  if (!c) {
    failures++
    console.log('FAIL: ' + m)
  } else console.log('ok: ' + m)
}

async function wipeEmulators() {
  await fetch(`http://127.0.0.1:8085/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })
}

;(async () => {
  await wipeEmulators()
  const browser = await chromium.launch()
  const errors = []
  async function newUser(name) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
    page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`))
    return page
  }
  const body = (page) => page.locator('main').innerText()
  async function login(page, email) {
    await page.goto(B + '/login')
    await page.fill('#li-email', email)
    await page.fill('#li-pw', PW)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL((u) => !u.hash.startsWith('#/login'), { timeout: 15000 })
    await page.waitForTimeout(800)
  }

  /* ---------------------------------------------------- first supervisor */
  const sup = await newUser('supervisor')
  await sup.goto(B + '/overview')
  await sup.waitForURL(/#\/login/)
  check(true, 'protected page redirects to sign-in')
  await sup.waitForSelector('#su-name')
  await sup.fill('#su-name', 'Amira Supervisor')
  await sup.fill('#li-email', 'supervisor@derbigum.test')
  await sup.fill('#li-pw', PW)
  await sup.fill('#su-conf', PW)
  await sup.getByRole('button', { name: 'Create supervisor account' }).click()
  await sup.waitForURL(/#\/overview/, { timeout: 15000 })
  await sup.getByRole('button', { name: 'Load initial data' }).click()
  await sup.getByText('Registered products').first().waitFor({ timeout: 30000 })
  check((await body(sup)).includes('Awaiting QC'), 'supervisor created, initial data loaded into Firestore')

  /* --------------------------------------------------------- navigation */
  const supNav = await sup.locator('aside nav').innerText()
  check(!supNav.includes('Simulation lab') && !supNav.includes('Engineering rationale') && !supNav.includes('AS-IS vs TO-BE') && supNav.includes('Performance & KPIs'), 'Sidebar: no Discover group, no simulation lab')
  await sup.goto(B + '/lab')
  await sup.waitForTimeout(400)
  check((await sup.locator('body').innerText()).includes('Page not found'), 'Simulation lab removed')

  /* ------------------------------------------------- QC gate on the real exit form */
  await sup.goto(B + '/inventory?tab=exit')
  await sup.waitForTimeout(400)
  await sup.selectOption('#ex-lot', 'LOT-019')
  await sup.getByRole('button', { name: 'Dispatch', exact: true }).click()
  await sup.waitForTimeout(300)
  check((await body(sup)).includes('BLOCKED!') && (await body(sup)).includes('Quality approval required before dispatch.'), 'QC gate: dispatch of a pending lot blocked')

  /* ----------------------------------------------------- risk-based count plan */
  await sup.goto(B + '/inventory?tab=count')
  await sup.waitForTimeout(500)
  const planText = await body(sup)
  check(planText.includes('count plan') && planText.includes('Recount') && planText.includes('Overdue') && planText.includes('Random check'), 'Count plan: mandatory recount + overdue + random check listed')
  await sup.locator('tr', { hasText: 'LOT-013' }).first().getByRole('button', { name: 'Count' }).click()
  check((await body(sup)).includes('Why count') && !(await sup.locator('main form').first().innerText()).includes('5,000'), 'Count plan: risk explained, system quantity hidden (blind count)')
  await sup.fill('#ct-phys', '5000')
  await sup.getByRole('button', { name: 'Record count' }).click()
  await sup.waitForTimeout(400)
  check((await body(sup)).includes('Recount matches the system'), 'Recount by another operator clears a counting error')

  await sup.goto(B + '/impact')
  await sup.waitForTimeout(500)
  const kpi = await body(sup)
  check(kpi.includes('Inventory record accuracy') && kpi.includes('Hit rate by selection method') && kpi.includes('Root causes of adjustments') && !kpi.includes('Baseline'), 'KPI dashboard: measured indicators only')

  /* --------------------------------------------- map, receipt, picking */
  await sup.goto(B + '/map')
  await sup.waitForTimeout(400)
  check((await body(sup)).includes('Finished goods A') && !(await body(sup)).includes('Semi-finished'), 'Map: zones A/B/C, no semi-finished zone')
  await sup.getByPlaceholder('Find a product, lot or location…').fill('LOT-003')
  await sup.waitForTimeout(200)
  await sup.keyboard.press('Enter')
  check((await body(sup)).includes('Located:'), 'Map: located LOT-003')
  await sup.locator('main aside').getByRole('button', { name: 'Move' }).first().click()
  await sup.locator('button[title^="RM-Z03-S04-P2"]').click()
  await sup.getByRole('dialog').getByRole('button', { name: 'Confirm move' }).click()
  await sup.waitForTimeout(500)
  check((await body(sup)).includes('RM-Z03-S04'), 'Map: LOT-003 moved')

  await sup.goto(B + '/inventory?tab=receive')
  await sup.waitForTimeout(400)
  await sup.selectOption('#rc-p', 'MP-2026-003')
  await sup.fill('#rc-q', '75')
  await sup.getByRole('button', { name: 'Register receipt' }).click()
  await sup.waitForTimeout(500)
  check((await sup.locator('body').innerText()).includes('pending QC'), 'Inventory: lot received into QC quarantine')
  await sup.fill('#rc-q', '-5')
  await sup.getByRole('button', { name: 'Register receipt' }).click()
  check((await body(sup)).includes('Enter a quantity greater than zero.'), 'Inventory: invalid quantity refused')

  await sup.goto(B + '/inventory?tab=pick&product=MP-2026-004')
  await sup.waitForTimeout(400)
  await sup.fill('#pk-q', '999')
  await sup.getByRole('button', { name: 'Pick (FIFO)' }).click()
  check((await body(sup)).includes('Not enough eligible stock'), 'Pick: over-quantity prevented')

  await sup.goto(B + '/abc')
  await sup.waitForTimeout(400)
  check((await body(sup)).includes('Relocation suggestions') && (await body(sup)).includes('LOT-033'), 'ABC: A-class lot stored in zone C is suggested for relocation')

  /* ------------------------------------------------- persistence (Firestore) */
  await sup.goto(B + '/inventory?tab=count')
  await sup.reload()
  await sup.getByText('Counting error').first().waitFor({ timeout: 15000 })
  check(true, 'Persistence: data survives reload (Firestore)')

  /* ---------------------------------------------------------- employees */
  async function addEmployee(name, email, role) {
    await sup.getByRole('button', { name: 'Add employee' }).first().click()
    await sup.fill('#em-name', name)
    await sup.fill('#em-email', email)
    await sup.selectOption('#em-role', role)
    await sup.fill('#em-pw', PW)
    await sup.getByRole('dialog').getByRole('button', { name: 'Add employee' }).click()
    await sup.getByRole('dialog').waitFor({ state: 'detached', timeout: 15000 })
  }
  await sup.goto(B + '/employees')
  await sup.waitForTimeout(500)
  await addEmployee('Sami Storekeeper', 'wh@derbigum.test', 'STOREKEEPER')
  await addEmployee('Leila QC', 'qc@derbigum.test', 'QC_INSPECTOR')
  await addEmployee('Karim Shipping', 'shp@derbigum.test', 'SHIPPING')
  await sup.waitForTimeout(600)
  const staff = await body(sup)
  check(staff.includes('WH-01') && staff.includes('QC-01') && staff.includes('SHP-01'), 'Employees: accounts created with role codes')

  /* ------------------------------------------- roles see only their part */
  const wh = await newUser('storekeeper')
  await login(wh, 'wh@derbigum.test')
  check(wh.url().includes('/inventory') && wh.url().includes('putaway'), 'Storekeeper lands on the put-away list')
  const nav = await wh.locator('aside nav').innerText()
  check(nav.includes('Warehouse map') && nav.includes('Scan QR') && nav.includes('Products & lots') && !nav.includes('Alerts') && !nav.includes('QC gate'), 'Storekeeper menu: shared pages + own work only')
  await wh.goto(B + '/alerts')
  await wh.waitForTimeout(400)
  check((await body(wh)).includes('Not available for your role'), 'Storekeeper cannot open supervisor pages')

  const qc = await newUser('qc')
  await login(qc, 'qc@derbigum.test')
  check(qc.url().includes('/quality'), 'QC inspector lands on the QC gate')

  const shp = await newUser('shipping')
  await login(shp, 'shp@derbigum.test')
  check(shp.url().includes('tab=exit'), 'Shipping lands on dispatch')

  /* ------------------------------ two-operator count: difference, recount, adjustment */
  await wh.goto(B + '/inventory?tab=count')
  await wh.waitForTimeout(500)
  await wh.selectOption('#ct-lot', 'LOT-016')
  await wh.fill('#ct-phys', '1790')
  await wh.getByRole('button', { name: 'Record count' }).click()
  await wh.waitForTimeout(400)
  check((await body(wh)).includes('Difference found'), 'Storekeeper count: difference found')
  await wh.selectOption('#ct-lot', '')
  await wh.selectOption('#ct-lot', 'LOT-016')
  check((await body(wh)).includes('must be done by another operator'), 'The same storekeeper cannot recount')
  await sup.goto(B + '/inventory?tab=count')
  await sup.waitForTimeout(800)
  await sup.selectOption('#ct-lot', 'LOT-016')
  await sup.fill('#ct-phys', '1790')
  await sup.getByRole('button', { name: 'Record count' }).click()
  await sup.waitForTimeout(400)
  check((await body(sup)).includes('Difference confirmed by the recount'), 'Supervisor recount confirms the difference')
  await sup.selectOption('#ad-c', 'DAMAGE')
  await sup.getByRole('button', { name: 'Apply adjustment' }).click()
  await sup.waitForTimeout(500)
  check((await body(sup)).includes('Damage'), 'Adjustment recorded with its root cause')

  /* -------------------------------- real-time notifications across users */
  await wh.goto(B + '/inventory?tab=putaway')
  await wh.waitForTimeout(800)
  await qc.locator('tr', { hasText: 'LOT-021' }).getByRole('button', { name: 'Approve' }).click()
  await qc.getByRole('dialog').getByRole('button', { name: 'Approve lot' }).click()
  await wh.getByText('New task').first().waitFor({ timeout: 15000 })
  check(true, 'Storekeeper receives a live notification after the QC decision')
  const row = wh.locator('li', { hasText: 'LOT-021' })
  await row.waitFor({ timeout: 10000 })
  check((await row.innerText()).includes('FGA-'), 'Put-away suggestion uses ABC zone A for a fast mover')
  await row.getByRole('button', { name: 'Put away' }).click()
  await shp.getByText('New task').first().waitFor({ timeout: 15000 })
  check(true, 'Shipping receives a live "ready for dispatch" notification')
  const bell = await shp.getByRole('button', { name: /Notifications \(\d+\)/ }).getAttribute('aria-label')
  check(/\((?!0\))\d+\)/.test(bell || ''), 'Shipping bell shows unread tasks: ' + bell)

  /* --------------------------------------------- landing: themes, no demo, no disclaimers */
  await sup.goto(B + '/')
  await sup.waitForTimeout(1500)
  const landing = await sup.locator('body').innerText()
  check(!/guided demo|not connected|simulat|installable app/i.test(landing), 'Landing: no guided demo, no disclaimer')
  const themeBtn = sup.locator('header button[aria-label^="Theme"]').first()
  for (let i = 0; i < 3 && !(await sup.evaluate(() => document.documentElement.classList.contains('dark'))); i++) await themeBtn.click()
  const dark = await sup.evaluate(() => getComputedStyle(document.querySelector('.landing')).backgroundColor)
  for (let i = 0; i < 3 && (await sup.evaluate(() => document.documentElement.classList.contains('dark'))); i++) await themeBtn.click()
  const light = await sup.evaluate(() => getComputedStyle(document.querySelector('.landing')).backgroundColor)
  check(dark !== light, `Landing: light and dark themes (${light} / ${dark})`)

  /* ------------------------------------------------------------------ RTL */
  await sup.goto(B + '/overview')
  await sup.waitForTimeout(500)
  await sup.selectOption('#lang', 'ar')
  await sup.waitForTimeout(300)
  check((await sup.evaluate(() => document.documentElement.dir)) === 'rtl', 'Arabic: RTL applied')
  await sup.selectOption('#lang', 'en')

  const real = errors.filter((e) => !/favicon|ERR_CONNECTION_REFUSED/.test(e))
  console.log(real.length ? 'ERRORS:\n' + real.join('\n') : 'no console errors')
  if (real.length) failures++
  await browser.close()
  process.exitCode = failures ? 1 : 0
})()

// End-to-end walkthrough of the jury scenarios. Run `npm run build && npm run preview` first,
// then: npm i -D playwright && npx playwright install chromium && npm run e2e
const { chromium } = require('playwright');
const assert = (c, m) => { if (!c) { console.log('FAIL: ' + m); process.exitCode = 1 } else console.log('ok: ' + m) };
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const B = (process.env.BASE_URL || 'http://localhost:4173/') + '#';
  await page.goto(B + '/overview'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForTimeout(800);
  const body = () => page.locator('main').innerText();

  // Scenario A
  await page.goto(B + '/lab?s=A'); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Receive lot' }).click();
  await page.getByRole('button', { name: 'Attempt dispatch' }).click();
  assert((await body()).includes('BLOCKED!') && (await body()).includes('Quality approval required before dispatch.'), 'A: dispatch blocked');
  await page.getByRole('button', { name: 'Approve QC' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Approve lot' }).click();
  await page.getByRole('button', { name: 'Retry dispatch' }).click();
  assert((await body()).includes('DISPATCH APPROVED'), 'A: dispatch approved after QC');
  

  // Scenario B
  await page.goto(B + '/lab?s=B'); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Create two lots' }).click();
  await page.getByRole('button', { name: /Pick newest lot/ }).click();
  assert((await body()).includes('FIFO WARNING'), 'B: FIFO warning');
  await page.getByRole('button', { name: /Use LOT-\d+ instead/ }).click();
  assert((await body()).includes('FIFO RESPECTED'), 'B: FIFO followed');

  // Scenario C
  await page.goto(B + '/lab?s=C'); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Add expired lot' }).click();
  await page.getByRole('button', { name: 'Attempt picking' }).click();
  assert((await body()).includes('PICKING BLOCKED'), 'C: expired pick blocked');
  await page.getByRole('button', { name: 'Show alert' }).click();
  assert((await body()).includes('Expired product'), 'C: expiry alert shown');
  await page.getByRole('button', { name: 'Move to returns zone' }).click();
  assert((await body()).includes('What this demonstrates'), 'C: completed');

  // Scenario D
  await page.goto(B + '/lab?s=D'); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Create lot' }).click();
  await page.getByRole('button', { name: 'Compare quantities' }).click();
  assert((await body()).includes('DISCREPANCY DETECTED'), 'D: discrepancy detected');
  await page.fill('#ld-r', 'Recount confirmed');
  await page.getByRole('button', { name: /Apply adjustment/ }).click();
  assert((await body()).includes('stock adjustments require a supervisor'), 'D: storekeeper refused');
  await page.selectOption('#ld-op', 'SUP-01');
  await page.getByRole('button', { name: /Apply adjustment/ }).click();
  assert((await body()).includes('ADJUSTMENT RECORDED'), 'D: supervisor adjusted');

  // Scenario E
  await page.goto(B + '/lab?s=E'); await page.waitForTimeout(300);
  await page.getByPlaceholder(/Epoxy/).click(); await page.getByPlaceholder(/Epoxy/).fill('LOT-006');
  await page.waitForTimeout(400); await page.keyboard.press('Enter');
  assert((await body()).includes('LOT-006 is at RM-Z02-S02-P1'), 'E: located');
  

  // Map search + move
  await page.goto(B + '/map'); await page.waitForTimeout(300);
  await page.getByPlaceholder('Find a product, lot or location…').fill('LOT-003');
  await page.waitForTimeout(200); await page.keyboard.press('Enter');
  assert((await body()).includes('Located:'), 'Map: located LOT-003');
  await page.locator('aside').getByRole('button', { name: 'Move' }).first().click();
  await page.locator('button[title^="RM-Z03-S04-P2"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm move' }).click();
  await page.waitForTimeout(300);
  assert((await body()).includes('RM-Z03-S04'), 'Map: LOT-003 moved');
  

  // Inventory receive
  await page.goto(B + '/inventory?tab=receive'); await page.waitForTimeout(300);
  await page.selectOption('#rc-p', 'MP-2026-003');
  await page.fill('#rc-q', '75');
  await page.getByRole('button', { name: 'Register receipt' }).click();
  await page.waitForTimeout(300);
  assert((await page.locator('body').innerText()).includes('pending QC'), 'Inventory: lot received');
  // invalid input
  await page.fill('#rc-q', '-5'); await page.getByRole('button', { name: 'Register receipt' }).click();
  assert((await body()).includes('Enter a quantity greater than zero.'), 'Inventory: invalid qty refused');

  // Pick over-quantity
  await page.goto(B + '/inventory?tab=pick&product=MP-2026-004'); await page.waitForTimeout(300);
  await page.fill('#pk-q', '999'); await page.getByRole('button', { name: 'Pick (FIFO)' }).click();
  assert((await body()).includes('Not enough eligible stock'), 'Pick: over-quantity prevented');

  // Persistence
  await page.goto(B + '/lab?s=A'); await page.waitForTimeout(300); await page.reload(); await page.waitForTimeout(800);
  assert((await body()).includes('DISPATCH APPROVED'), 'Persistence: lab state survives reload');

  // Guided demo + Arabic
  await page.goto(B + '/'); await page.getByRole('button', { name: 'START INTERACTIVE DEMONSTRATION' }).first().click();
  await page.waitForTimeout(3000);
  assert((await page.locator('body').innerText()).includes('Discover the industrial problem'), 'Demo: bar visible');
  
  await page.goto(B + '/overview'); await page.selectOption('#lang', 'ar'); await page.waitForTimeout(300);
  assert((await page.evaluate(() => document.documentElement.dir)) === 'rtl', 'Arabic: RTL applied');
  await page.selectOption('#lang', 'en');
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
  await browser.close();
})();

// Verifies every static key used in the source exists in each locale, and that locales share the same key set.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { execSync } from 'node:child_process'
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flat(v, p + k + '.') : [p + k]))
const load = async (l) => {
  execSync(`npx --yes esbuild src/i18n/locales/${l}.ts --format=esm --outfile=node_modules/.tmp/i18n-${l}.mjs --log-level=error`)
  return (await import(pathToFileURL(join(process.cwd(), `node_modules/.tmp/i18n-${l}.mjs`)).href)).default
}
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
const used = []
for (const f of walk('src').filter((f) => /\.(vue|ts)$/.test(f) && !f.includes('locales'))) {
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(/\bt\(\s*(['"])([\w.-]+)\1/g)) used.push(m[2])
  for (const m of src.matchAll(/title:\s*'(nav\.[\w.]+)'/g)) used.push(m[1])
}
const dyn = {
  category: ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED'], unit: ['kg', 'pcs', 'L', 'roll'], qc: ['PENDING_QC', 'APPROVED', 'REJECTED', 'EXPIRED'],
  stock: ['IN_STOCK', 'STAGED', 'CONSUMED', 'DISPATCHED', 'SCRAPPED', 'RETURNED'], severity: ['CRITICAL', 'WARNING', 'INFO'], expiry: ['NONE', 'OK', 'WARNING', 'CRITICAL', 'EXPIRED'],
  status: ['OPEN', 'RESOLVED', 'COMPLETED', 'WARNING', 'BLOCKED', 'MATCH', 'DISCREPANCY', 'ADJUSTED'], role: ['RECEIVING', 'QC_INSPECTOR', 'STOREKEEPER', 'SUPERVISOR', 'PRODUCTION', 'SHIPPING', 'SYSTEM'],
  zone: ['REC', 'INS', 'QCQ', 'RM', 'SF', 'FG', 'RET', 'PCK'], zoneShort: ['REC', 'INS', 'QCQ', 'RM', 'SF', 'FG', 'RET', 'PCK'], zoneDesc: ['REC', 'INS', 'QCQ', 'RM', 'SF', 'FG', 'RET', 'PCK'],
  event: ['RECEIPT', 'INSPECTION', 'QC_DECISION', 'PUTAWAY', 'TRANSFER', 'PRODUCTION_PICK', 'PRODUCTION_SUPPLY', 'DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP', 'ADJUSTMENT', 'CYCLE_COUNT', 'EXPIRY_FLAG', 'BLOCKED', 'FIFO_OVERRIDE', 'PRODUCT_REGISTERED', 'ALERT_RESOLVED', 'SCENARIO_RESET', 'SYSTEM_RESET', 'ERP_EXPORT'],
  alertType: ['EXPIRED', 'EXPIRING_SOON', 'LOW_STOCK', 'MISSING_LOCATION', 'PENDING_QC', 'REJECTED', 'FIFO_VIOLATION', 'STOCK_DISCREPANCY'],
  block: ['NOT_IN_STOCK', 'NO_QUANTITY', 'PENDING_QC', 'REJECTED', 'EXPIRED', 'NO_LOCATION', 'WRONG_FLOW', 'QC_ROLE_REQUIRED', 'ADJUST_ROLE_REQUIRED'],
  placement: ['OCCUPIED', 'ZONE_CATEGORY', 'ZONE_QC', 'SAME_LOCATION', 'UNKNOWN_SHELF'],
  'gate.action': ['PENDING_QC', 'REJECTED', 'EXPIRED', 'NO_LOCATION', 'NO_QUANTITY', 'NOT_IN_STOCK', 'WRONG_FLOW'],
  exit: ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'], 'exit.rule': ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'], 'exit.submit': ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'], 'exit.done': ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'],
  'impact.a': ['searchesPerDay', 'searchMinAsIs', 'searchMinToBe', 'movementsPerDay', 'slipMinAsIs', 'slipMinToBe', 'copiesPerSlip', 'daysPerWeek'],
  'impact.slip': ['ENTRY', 'EXIT', 'TRANSFER', 'PICKING'], 'impact.tech': ['digital', 'blocked', 'fifoOverrides', 'picks', 'alertsRaised', 'alertsResolved', 'eventsPerLot', 'expiryFlags'],
  'integration.tx': ['receipt', 'transfer', 'issueWo', 'shipment', 'returnSupplier', 'unplannedIssue', 'adjustment', 'other'],
  'lab.status': ['todo', 'progress', 'done'], 'landing.comp': ['c1', 'c2', 'c3', 'c4', 'c5'], 'landing.method': ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'],
  'landing.obs': Array.from({ length: 12 }, (_, i) => 'o' + (i + 1)), 'landing.theme': ['stock', 'organization', 'quality', 'paper'], 'lot.mode': ['PICK', 'DISPATCH'],
  'nav.group': ['discover', 'explore', 'simulate', 'validate', 'measure'], place: ['SUPPLIER', 'PRODUCTION-LINE', 'CUSTOMER', 'DISPOSAL', 'PCK'],
  'process.doc': ['deliveryNote', 'entrySlip', 'whiteTape', 'transferSlip', 'manufacturingOrder', 'pickingList', 'exitSlip'],
  'process.rec': ['RECEIPT', 'QR', 'QC_DECISION', 'PUTAWAY', 'AUDIT', 'MO', 'FIFO', 'PRODUCTION_PICK', 'PRODUCTION_SUPPLY'],
  'quality.rules': ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'], 'rationale.col': ['problem', 'mechanism', 'rule', 'validate', 'kpi'],
  stage: ['receiving', 'inspection', 'qc', 'storage', 'transfer', 'picking', 'supply', 'dispatch'],
  sys: ['autoExpiry', 'toInspection', 'toQuarantine', 'qcConform', 'qcNonConform', 'putaway', 'reorganization', 'fifoBlockedAccess', 'productionRequest', 'customerOrder', 'inspectionConform', 'cycleCount', 'outdoorNote', 'inHouseOutput', 'toReturns', 'relocation', 'fifoPlan', 'masterReset', 'erpExport'],
}
for (const t of dyn.alertType) for (const f of ['alertMsg', 'alertAction', 'alertRule']) used.push(`${f}.${t}`)
for (const s of ['problem', 'explore', 'scan', 'qc', 'fifo', 'alerts', 'process', 'impact']) for (const f of ['title', 'text', 'todo']) used.push(`demo.steps.${s}.${f}`)
for (const k of ['inventoryAccuracy', 'avgLocateSeconds', 'traceability', 'qcCompliance', 'expiryDetection', 'paperMovements', 'discrepancies', 'occupancy']) for (const f of ['name', 'def', 'target', 'how']) used.push(`impact.kpi.${k}.${f}`)
for (const id of 'ABCDE') for (const f of ['title', 'goal', 'explain', 'kpi', 'short']) used.push(`lab.${id}.${f}`)
for (const id of ['map', 'qr', 'qc', 'fifo', 'alerts', 'audit', 'lab', 'impact']) for (const f of ['title', 'text']) used.push(`landing.feature.${id}.${f}`)
for (const id of ['discover', 'explore', 'simulate', 'validate', 'measure']) for (const f of ['title', 'text']) used.push(`landing.journey.${id}.${f}`)
for (const [p, vals] of Object.entries(dyn)) for (const v of vals) used.push(`${p}.${v}`)
// ops codes from the store
const store = readFileSync('src/stores/warehouse.ts', 'utf8') + readFileSync('src/components/lab/ScenarioB.vue', 'utf8')
for (const m of store.matchAll(/(?:fail|done)\(\s*'(\w+)'/g)) used.push('ops.' + m[1])
for (const m of store.matchAll(/code: '(\w+)'/g)) used.push('ops.' + m[1])
const need = [...new Set(used)]
const en = new Set(flat(await load('en')))
let bad = 0
for (const l of ['en', 'fr', 'ar']) {
  const keys = new Set(flat(await load(l)))
  const missing = need.filter((k) => !keys.has(k))
  const extraVsEn = l === 'en' ? [] : [...en].filter((k) => !keys.has(k))
  if (missing.length || extraVsEn.length) bad++
  console.log(`${l}: ${keys.size} keys, missing used=${missing.length}`, missing.slice(0, 60).join(' '), extraVsEn.length ? `\n   missing vs en=${extraVsEn.length}: ${extraVsEn.slice(0, 40).join(' ')}` : '')
}
process.exit(bad ? 1 : 0)

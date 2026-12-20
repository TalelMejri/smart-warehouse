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
for (const f of walk('src').filter((f) => /\.(tsx?)$/.test(f) && !f.includes('locales'))) {
  const src = readFileSync(f, 'utf8')
  for (const m of src.matchAll(/\bt\(\s*(['"])([\w.-]+)\1/g)) used.push(m[2])
  for (const m of src.matchAll(/title:\s*'(nav\.[\w.]+)'/g)) used.push(m[1])
}
const dyn = {
  category: ['RAW_MATERIAL', 'PACKAGING', 'FINISHED'], unit: ['kg', 'pcs', 'L', 'roll', 'bag', 'drum'], qc: ['PENDING_QC', 'APPROVED', 'REJECTED', 'EXPIRED'],
  stock: ['IN_STOCK', 'STAGED', 'CONSUMED', 'DISPATCHED', 'SCRAPPED', 'RETURNED'], severity: ['CRITICAL', 'WARNING', 'INFO'], expiry: ['NONE', 'OK', 'WARNING', 'CRITICAL', 'EXPIRED'],
  status: ['OPEN', 'RESOLVED', 'COMPLETED', 'WARNING', 'BLOCKED', 'MATCH', 'DISCREPANCY', 'ADJUSTED', 'CLEARED'], role: ['QC_INSPECTOR', 'STOREKEEPER', 'SUPERVISOR', 'PRODUCTION', 'SHIPPING', 'SYSTEM'],
  zone: ['QCQ', 'RM', 'FGA', 'FGB', 'FGC', 'RET', 'PCK'], zoneShort: ['QCQ', 'RM', 'FGA', 'FGB', 'FGC', 'RET', 'PCK'], zoneDesc: ['QCQ', 'RM', 'FGA', 'FGB', 'FGC', 'RET', 'PCK'],
  'notif.msg': ['QC_REQUIRED', 'PUTAWAY', 'RETURN', 'READY_TO_SHIP'], 'notif.action': ['QC_REQUIRED', 'PUTAWAY', 'RETURN', 'READY_TO_SHIP'],
  'employees.rights': ['SUPERVISOR', 'STOREKEEPER', 'QC_INSPECTOR', 'PRODUCTION', 'SHIPPING'], 'abc.rule': ['A', 'B', 'C'],
  'inventory.tab': ['putaway', 'stock', 'receive', 'register', 'transfer', 'pick', 'exit', 'count'],
  'auth.errors': ['invalid', 'tooMany', 'network', 'weak', 'mismatch', 'emailInUse', 'invalidEmail', 'generic', 'setupDone', 'notEnabled'],
  event: ['RECEIPT', 'QC_DECISION', 'PUTAWAY', 'TRANSFER', 'PRODUCTION_PICK', 'PRODUCTION_SUPPLY', 'DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP', 'ADJUSTMENT', 'CYCLE_COUNT', 'EXPIRY_FLAG', 'BLOCKED', 'FIFO_OVERRIDE', 'PRODUCT_REGISTERED', 'ALERT_RESOLVED', 'SCENARIO_RESET', 'SYSTEM_RESET'],
  alertType: ['EXPIRED', 'EXPIRING_SOON', 'LOW_STOCK', 'MISSING_LOCATION', 'PENDING_QC', 'REJECTED', 'FIFO_VIOLATION', 'STOCK_DISCREPANCY'],
  block: ['NOT_IN_STOCK', 'NO_QUANTITY', 'PENDING_QC', 'REJECTED', 'EXPIRED', 'NO_LOCATION', 'WRONG_FLOW', 'QC_ROLE_REQUIRED', 'ADJUST_ROLE_REQUIRED'],
  placement: ['OCCUPIED', 'ZONE_CATEGORY', 'ZONE_QC', 'SAME_LOCATION', 'UNKNOWN_SHELF'],
  'gate.action': ['PENDING_QC', 'REJECTED', 'EXPIRED', 'NO_LOCATION', 'NO_QUANTITY', 'NOT_IN_STOCK', 'WRONG_FLOW'],
  exit: ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'], 'exit.rule': ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'], 'exit.submit': ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'], 'exit.done': ['DISPATCH', 'RETURN_TO_SUPPLIER', 'SCRAP'],
  'impact.tone': ['good', 'warn', 'crit', 'progress', 'neutral'], 'impact.group': ['targeted', 'random', 'manual'],
  trigger: ['RECOUNT', 'OVERDUE', 'EXPIRY', 'RISK', 'RANDOM', 'MANUAL'], 'sys.cause': ['MISSED_SCAN', 'WRONG_LOCATION', 'DAMAGE', 'EXPIRED_DISPOSED', 'UNRECORDED_RETURN', 'OTHER'],
  'count.result': ['countMatch', 'countDiscrepancy', 'recountCleared', 'countConfirmed'], 'count.next': ['countMatch', 'countDiscrepancy', 'recountCleared', 'countConfirmed'],
  'why.f': ['movement', 'discrepancy', 'expiry', 'value', 'age'], 
  'lot.mode': ['PICK', 'DISPATCH'],
  'nav.group': ['explore', 'operate', 'validate', 'measure', 'admin', 'help'], theme: ['system', 'light', 'dark'],
  'assistant.tool': ['warehouse_summary', 'search_stock', 'get_lot', 'list_alerts', 'expiring_stock', 'count_plan', 'explain_risk', 'my_tasks', 'performance_kpis'],
  'assistant.used': ['warehouse_summary', 'search_stock', 'get_lot', 'list_alerts', 'expiring_stock', 'count_plan', 'explain_risk', 'my_tasks', 'performance_kpis'],
  'assistant.err': ['not_configured', 'not_deployed', 'rate_limited', 'overloaded', 'refusal', 'too_long', 'stopped', 'unauthenticated', 'inactive', 'failed'],
  'landing.card.qc': ['title', 'text'], 'landing.card.qr': ['title', 'text'], 'landing.card.count': ['title', 'text'], 'landing.card.ai': ['title', 'text'], place: ['SUPPLIER', 'PRODUCTION-LINE', 'CUSTOMER', 'DISPOSAL', 'PCK'],
  'process.doc': ['deliveryNote', 'entrySlip', 'whiteTape', 'transferSlip', 'manufacturingOrder', 'pickingList', 'exitSlip'],
  'process.rec': ['RECEIPT', 'QR', 'QC_DECISION', 'PUTAWAY', 'AUDIT', 'MO', 'FIFO', 'PRODUCTION_PICK', 'PRODUCTION_SUPPLY'],
  'quality.rules': ['r1', 'r2', 'r3', 'r4', 'r5', 'r6'], 'rationale.col': ['problem', 'mechanism', 'rule', 'validate', 'kpi'],
  stage: ['receiving', 'inspection', 'qc', 'storage', 'transfer', 'picking', 'supply', 'dispatch'],
  sys: ['autoExpiry', 'toInspection', 'toQuarantine', 'qcConform', 'qcNonConform', 'putaway', 'reorganization', 'fifoBlockedAccess', 'productionRequest', 'customerOrder', 'inspectionConform', 'cycleCount', 'outdoorNote', 'inHouseOutput', 'toReturns', 'relocation', 'fifoPlan', 'masterReset', 'abcOverflow', 'abcRelocation', 'recountCleared'],
}
for (const t of dyn.alertType) for (const f of ['alertMsg', 'alertAction', 'alertRule']) used.push(`${f}.${t}`)
for (const r of ['SUPERVISOR', 'STOREKEEPER', 'QC_INSPECTOR', 'PRODUCTION', 'SHIPPING']) for (const i of [1, 2, 3, 4]) used.push(`assistant.s.${r}.${i}`)
for (const [p, vals] of Object.entries(dyn)) for (const v of vals) used.push(`${p}.${v}`)
// ops codes from the store
const store = readFileSync('src/stores/warehouse.ts', 'utf8')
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

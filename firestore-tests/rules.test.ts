/**
 * Security-rules tests: they talk to the Firestore emulator directly (no app code), as an attacker would.
 * Each identity is a separate SDK connection with an emulator mock token; setup data is written through
 * the emulator's admin REST API, which bypasses the rules.
 * Run with `npm run test:rules` (starts the emulator, runs these tests, stops it).
 */
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectFirestoreEmulator, deleteDoc, doc, getDoc, getFirestore, setDoc, setLogLevel, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'

// Denied writes are the point of these tests: keep the SDK from logging each refusal.
setLogLevel('silent')

const PROJECT = 'demo-smart-warehouse'
const HOST = '127.0.0.1'
const PORT = 8085
const BASE = `http://${HOST}:${PORT}/v1/projects/${PROJECT}/databases/(default)/documents`

/* ------------------------------------------------------------- helpers */
const apps: FirebaseApp[] = []
const dbs = new Map<string, Firestore>()
function as(uid: string | null): Firestore {
  const key = uid ?? '(anonymous)'
  if (!dbs.has(key)) {
    const app = initializeApp({ projectId: PROJECT, apiKey: 'test' }, `rules-${key}`)
    apps.push(app)
    const db = getFirestore(app)
    connectFirestoreEmulator(db, HOST, PORT, uid ? { mockUserToken: { user_id: uid, sub: uid } } : undefined)
    dbs.set(key, db)
  }
  return dbs.get(key)!
}
const anon = () => as(null)

async function denied(p: Promise<unknown>) {
  try {
    await p
  } catch (e) {
    expect((e as { code?: string }).code).toBe('permission-denied')
    return
  }
  throw new Error('expected PERMISSION_DENIED, but the operation succeeded')
}
const allowed = (p: Promise<unknown>) => expect(p).resolves.not.toThrow()

type Json = string | number | boolean | null | Json[] | { [k: string]: Json }
function toValue(v: Json): object {
  if (v === null) return { nullValue: null }
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toValue) } }
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toValue(x)])) } }
}
/** Admin write (bypasses the rules). */
async function seed(path: string, data: Record<string, Json>) {
  const res = await fetch(`${BASE}/${path}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, toValue(v)])) }),
  })
  if (!res.ok) throw new Error(`seed ${path}: ${res.status} ${await res.text()}`)
}
async function seedDelete(path: string) {
  await fetch(`${BASE}/${path}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } })
}

/* ---------------------------------------------------------------- data */
const profile = (role: string, code: string, active = true) => ({ name: code, email: `${code.toLowerCase()}@derbigum.test`, role, code, active, createdAt: '2026-12-01T08:00:00Z', createdBy: null })
const lot = (over: Record<string, Json> = {}): Record<string, Json> => ({ id: 'LOT-100', productId: 'PF-2026-001', qcStatus: 'PENDING_QC', quantity: 50, shelfId: 'QCQ-Z01-S01', position: 1, qcBy: null, parentLotId: null, ...over })
const event = (operatorId: string, type = 'TRANSFER') => ({ id: 'EV-90001', ts: '2026-12-01T09:00:00Z', type, operatorId, status: 'COMPLETED' })
const meta = (rev = 7) => ({ version: 5, rev, settings: { expiryCriticalDays: 7, expiryWarningDays: 30, pendingQcMaxHours: 48, qrBaseUrl: '' }, counters: { event: 1, lot: 1, alert: 0, count: 0, notification: 0 }, updatedBy: 'SUP-01' })

beforeEach(async () => {
  await fetch(`http://${HOST}:${PORT}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' })
  await seed('meta/bootstrap', { uid: 'sup', at: 'x' })
  await seed('users/sup', profile('SUPERVISOR', 'SUP-01'))
  await seed('users/wh', profile('STOREKEEPER', 'WH-01'))
  await seed('users/qc', profile('QC_INSPECTOR', 'QC-01'))
  await seed('users/prd', profile('PRODUCTION', 'PRD-01'))
  await seed('users/shp', profile('SHIPPING', 'SHP-01'))
  await seed('users/gone', profile('STOREKEEPER', 'WH-09', false))
  await seed('meta/state', meta())
  await seed('lots/LOT-100', lot())
  await seed('lots/LOT-200', lot({ id: 'LOT-200', qcStatus: 'APPROVED', quantity: 80, shelfId: 'FGA-Z01-S01' }))
  await seed('events/EV-00001', event('WH-01'))
})
afterAll(async () => {
  await Promise.all(apps.map((a) => deleteApp(a)))
})

/* --------------------------------------------------------------- tests */
describe('access', () => {
  it('signed-out visitors cannot read warehouse data, only the setup flag', async () => {
    await denied(getDoc(doc(anon(), 'lots/LOT-100')))
    await denied(getDoc(doc(anon(), 'users/sup')))
    await allowed(getDoc(doc(anon(), 'meta/bootstrap')))
  })
  it('deactivated employees and accounts without a profile are locked out', async () => {
    await denied(getDoc(doc(as('gone'), 'lots/LOT-100')))
    await denied(getDoc(doc(as('stranger'), 'lots/LOT-100')))
    await allowed(getDoc(doc(as('wh'), 'lots/LOT-100')))
  })
})

describe('employees', () => {
  it('only a supervisor creates accounts and assigns roles', async () => {
    await allowed(setDoc(doc(as('sup'), 'users/new1'), profile('SHIPPING', 'SHP-02')))
    await denied(setDoc(doc(as('wh'), 'users/new2'), profile('SUPERVISOR', 'SUP-02')))
  })
  it('employees cannot promote themselves or read other profiles', async () => {
    await denied(updateDoc(doc(as('wh'), 'users/wh'), { role: 'SUPERVISOR', code: 'SUP-05' }))
    await denied(getDoc(doc(as('wh'), 'users/qc')))
    await allowed(getDoc(doc(as('wh'), 'users/wh')))
  })
  it('a supervisor cannot lock themselves out, nor delete accounts', async () => {
    await denied(updateDoc(doc(as('sup'), 'users/sup'), { active: false }))
    await denied(deleteDoc(doc(as('sup'), 'users/wh')))
    await allowed(updateDoc(doc(as('sup'), 'users/wh'), { active: false }))
  })
  it('the first-supervisor setup works only once', async () => {
    await seedDelete('meta/bootstrap')
    const db = as('first')
    const batch = writeBatch(db)
    batch.set(doc(db, 'users/first'), profile('SUPERVISOR', 'SUP-01'))
    batch.set(doc(db, 'meta/bootstrap'), { uid: 'first', at: 'now' })
    await allowed(batch.commit())
    const db2 = as('second')
    const again = writeBatch(db2)
    again.set(doc(db2, 'users/second'), profile('SUPERVISOR', 'SUP-02'))
    again.set(doc(db2, 'meta/bootstrap'), { uid: 'second', at: 'now' })
    await denied(again.commit())
  })
})

describe('QC gate', () => {
  it('only a QC inspector approves, under their own code', async () => {
    await denied(updateDoc(doc(as('wh'), 'lots/LOT-100'), { qcStatus: 'APPROVED', qcBy: 'WH-01' }))
    await denied(updateDoc(doc(as('qc'), 'lots/LOT-100'), { qcStatus: 'APPROVED', qcBy: 'QC-02' }))
    await allowed(updateDoc(doc(as('qc'), 'lots/LOT-100'), { qcStatus: 'APPROVED', qcBy: 'QC-01' }))
  })
  it('anyone may record the automatic expiry flag', async () => {
    await allowed(updateDoc(doc(as('shp'), 'lots/LOT-200'), { qcStatus: 'EXPIRED' }))
  })
  it('new lots start pending QC', async () => {
    await denied(setDoc(doc(as('wh'), 'lots/LOT-300'), lot({ id: 'LOT-300', qcStatus: 'APPROVED' })))
    await allowed(setDoc(doc(as('wh'), 'lots/LOT-300'), lot({ id: 'LOT-300' })))
    await denied(setDoc(doc(as('shp'), 'lots/LOT-301'), lot({ id: 'LOT-301' })))
  })
  it('production may create sub-lots of an approved lot only', async () => {
    await allowed(setDoc(doc(as('prd'), 'lots/LOT-200.1'), lot({ id: 'LOT-200.1', qcStatus: 'APPROVED', parentLotId: 'LOT-200' })))
    await denied(setDoc(doc(as('prd'), 'lots/LOT-100.1'), lot({ id: 'LOT-100.1', qcStatus: 'APPROVED', parentLotId: 'LOT-100' })))
  })
})

describe('stock and audit trail', () => {
  it('stock can only decrease, except a supervisor adjustment', async () => {
    await allowed(updateDoc(doc(as('shp'), 'lots/LOT-200'), { quantity: 70 }))
    await denied(updateDoc(doc(as('shp'), 'lots/LOT-200'), { quantity: 500 }))
    await allowed(updateDoc(doc(as('sup'), 'lots/LOT-200'), { quantity: 500 }))
  })
  it('events are append-only and recorded under the author’s own code', async () => {
    await allowed(setDoc(doc(as('wh'), 'events/EV-00002'), event('WH-01')))
    await denied(setDoc(doc(as('wh'), 'events/EV-00003'), event('QC-01')))
    await denied(setDoc(doc(as('wh'), 'events/EV-00004'), event('SYSTEM', 'QC_DECISION')))
    await allowed(setDoc(doc(as('wh'), 'events/EV-00005'), event('SYSTEM', 'EXPIRY_FLAG')))
    await denied(updateDoc(doc(as('wh'), 'events/EV-00001'), { operatorId: 'QC-01' }))
    await denied(deleteDoc(doc(as('wh'), 'events/EV-00001')))
  })
  it('the shared revision must advance by one and settings stay supervisor-only', async () => {
    await allowed(updateDoc(doc(as('wh'), 'meta/state'), { rev: 8, updatedBy: 'WH-01' }))
    await denied(updateDoc(doc(as('wh'), 'meta/state'), { rev: 20, updatedBy: 'WH-01' }))
    await denied(updateDoc(doc(as('wh'), 'meta/state'), { rev: 9, updatedBy: 'WH-01', 'settings.expiryCriticalDays': 1 }))
    await allowed(updateDoc(doc(as('sup'), 'meta/state'), { 'settings.expiryCriticalDays': 5 }))
  })
  it('counts are recorded under the counter’s own code; only another storekeeper’s recount clears a difference', async () => {
    const count = (op: string, status = 'DISCREPANCY') => ({ id: 'CC-0001', lotId: 'LOT-200', operatorId: op, digitalQty: 80, physicalQty: 78, diff: -2, status })
    await allowed(setDoc(doc(as('wh'), 'counts/CC-0001'), count('WH-01')))
    await denied(setDoc(doc(as('wh'), 'counts/CC-0002'), count('WH-02')))
    await denied(setDoc(doc(as('qc'), 'counts/CC-0003'), count('QC-01')))
    await denied(updateDoc(doc(as('wh'), 'counts/CC-0001'), { status: 'CLEARED' }))
    await seed('users/wh2', profile('STOREKEEPER', 'WH-02'))
    await denied(updateDoc(doc(as('wh2'), 'counts/CC-0001'), { status: 'ADJUSTED' }))
    await denied(updateDoc(doc(as('wh2'), 'counts/CC-0001'), { status: 'CLEARED', physicalQty: 80 }))
    await allowed(updateDoc(doc(as('wh2'), 'counts/CC-0001'), { status: 'CLEARED' }))
    await allowed(updateDoc(doc(as('sup'), 'counts/CC-0001'), { status: 'ADJUSTED', cause: 'DAMAGE' }))
  })
  it('a supervisor can load the full dataset in large batches', async () => {
    const db = as('sup')
    const batch = writeBatch(db)
    for (let i = 0; i < 450; i++) batch.set(doc(db, 'events', `EV-${10000 + i}`), event('SUP-01'))
    await allowed(batch.commit())
  })
})

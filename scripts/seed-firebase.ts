/**
 * Initial Firebase setup: creates one account per role and loads the demonstration dataset into Firestore.
 *
 *   npm run seed:firebase                  → the real project (test-8f6d7)
 *   npm run seed:emulator                  → the local emulators (`npm run emulators` must be running)
 *
 * Options (after `--`):
 *   --force-data         replace the warehouse data even if the database already has some
 *   --domain=example.com email domain of the initial accounts (default: smartwarehouse.test)
 *
 * It uses the normal client SDK, signed in as the supervisor, so every write goes through firestore.rules
 * (deploy them first: `npm run deploy:rules`). No service-account key is needed.
 *
 * Idempotent: existing accounts (same operator code) and existing data are kept. Generated passwords are
 * written to firebase-accounts[.emulator].local.json (git-ignored) and reused on the next run.
 *
 * If the project already has a supervisor created from the app, pass its credentials:
 *   SEED_SUPERVISOR_EMAIL=... SEED_SUPERVISOR_PASSWORD=... npm run seed:firebase
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut, updateProfile, type Auth,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, initializeFirestore, serverTimestamp, setDoc, terminate, writeBatch,
  type DocumentData, type DocumentReference, type Firestore,
} from 'firebase/firestore'
import type { UserProfile, WarehouseState } from '@/models/types'
import type { StaffRole } from '@/auth/roles'
import { STATE_VERSION } from '@/data/seed'
import { initialDemoState } from '@/stores/warehouse'
import { runRules } from '@/services/engine'
import { firebaseConfig } from '@/services/firebase'

/* ------------------------------------------------------------------ configuration */
const args = process.argv.slice(2)
const EMULATOR = args.includes('--emulator')
const FORCE_DATA = args.includes('--force-data')
const DOMAIN = (args.find((a) => a.startsWith('--domain='))?.split('=')[1] || process.env.SEED_EMAIL_DOMAIN || 'smartwarehouse.test').toLowerCase()
const CREDENTIALS_FILE = resolve(EMULATOR ? 'firebase-accounts.emulator.local.json' : 'firebase-accounts.local.json')
const EMULATOR_HOST = process.env.SEED_EMULATOR_HOST || '127.0.0.1'

/**
 * Initial accounts. The operator codes match the ones used in the demonstration history, so each sample
 * event belongs to a real login. Names are placeholders: rename them on the Employees page.
 */
const ACCOUNTS: { code: string; role: StaffRole; name: string; user: string }[] = [
  { code: 'SUP-01', role: 'SUPERVISOR', name: 'Supervisor', user: 'supervisor' },
  { code: 'WH-01', role: 'STOREKEEPER', name: 'Storekeeper 1', user: 'storekeeper1' },
  { code: 'WH-02', role: 'STOREKEEPER', name: 'Storekeeper 2', user: 'storekeeper2' },
  { code: 'QC-01', role: 'QC_INSPECTOR', name: 'QC Inspector 1', user: 'qc1' },
  { code: 'QC-02', role: 'QC_INSPECTOR', name: 'QC Inspector 2', user: 'qc2' },
  { code: 'PRD-01', role: 'PRODUCTION', name: 'Production', user: 'production' },
  { code: 'SHP-01', role: 'SHIPPING', name: 'Shipping', user: 'shipping' },
]

const COLLECTIONS = ['products', 'lots', 'events', 'alerts', 'counts', 'notifications'] as const

/* ------------------------------------------------------------------ helpers */
const log = (msg = '') => console.log(msg)
const codeOf = (e: unknown) => (e as { code?: string })?.code ?? ''
const newPassword = () => 'Sw-' + randomBytes(9).toString('base64url')

type Saved = Record<string, { password: string; code: string; role: StaffRole; name: string }>
const saved: Saved = existsSync(CREDENTIALS_FILE) ? JSON.parse(readFileSync(CREDENTIALS_FILE, 'utf8')) : {}
const saveCredentials = () => writeFileSync(CREDENTIALS_FILE, JSON.stringify(saved, null, 2) + '\n')

function connect(name: string): { app: FirebaseApp; auth: Auth; db: Firestore } {
  const config = EMULATOR ? { ...firebaseConfig, projectId: 'demo-smart-warehouse', apiKey: 'demo-key' } : firebaseConfig
  const app = initializeApp(config, name)
  const auth = getAuth(app)
  const db = initializeFirestore(app, { ignoreUndefinedProperties: true })
  if (EMULATOR) {
    connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true })
    connectFirestoreEmulator(db, EMULATOR_HOST, 8085)
  }
  return { app, auth, db }
}

/** Creates the Firebase Auth user, or signs in to it when it already exists and its password is known. */
async function ensureAuthUser(auth: Auth, email: string, password: string): Promise<{ uid: string; created: boolean }> {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    return { uid: cred.user.uid, created: true }
  } catch (e) {
    if (codeOf(e) !== 'auth/email-already-in-use') throw e
    const cred = await signInWithEmailAndPassword(auth, email, password)
    return { uid: cred.user.uid, created: false }
  }
}

function explain(e: unknown): string {
  const code = codeOf(e)
  if (code === 'permission-denied')
    return 'Firestore refused the request. Deploy the security rules first: `npx firebase login --reauth` then `npm run deploy:rules`.'
  if (code === 'auth/operation-not-allowed') return 'Enable Email/Password in Firebase console → Authentication → Sign-in method.'
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password')
    return 'Wrong password for an existing account. Put the right one in the credentials file or SEED_SUPERVISOR_PASSWORD.'
  return (e as Error)?.message ?? String(e)
}

/* ------------------------------------------------------------------ main */
async function main() {
  const main = connect('seed-supervisor')
  const second = connect('seed-employees') // creating a user signs it in: keep the supervisor session separate
  const { auth, db } = main

  log(`Target: ${EMULATOR ? 'local emulators (demo-smart-warehouse)' : `Firebase project ${firebaseConfig.projectId}`}`)

  /* 1. Supervisor (first-time setup, or sign in to the existing one) */
  const sup = ACCOUNTS[0]
  const supEmail = `${sup.user}@${DOMAIN}`
  const bootstrapped = (await getDoc(doc(db, 'meta', 'bootstrap'))).exists()
  let supervisorCode = sup.code

  if (!bootstrapped) {
    const password = saved[supEmail]?.password ?? newPassword()
    const { uid } = await ensureAuthUser(auth, supEmail, password)
    saved[supEmail] = { password, code: sup.code, role: sup.role, name: sup.name }
    saveCredentials()
    await updateProfile(auth.currentUser!, { displayName: sup.name })
    const now = new Date().toISOString()
    const profile: Omit<UserProfile, 'uid'> = { name: sup.name, email: supEmail, role: 'SUPERVISOR', code: sup.code, active: true, createdAt: now, createdBy: null }
    const batch = writeBatch(db)
    batch.set(doc(db, 'users', uid), profile)
    batch.set(doc(db, 'meta', 'bootstrap'), { uid, at: now })
    await batch.commit()
    log(`✔ ${sup.code.padEnd(6)} ${supEmail}  (first supervisor created)`)
  } else {
    const email = process.env.SEED_SUPERVISOR_EMAIL?.trim().toLowerCase() || supEmail
    const password = process.env.SEED_SUPERVISOR_PASSWORD || saved[email]?.password
    if (!password) {
      throw new Error(
        'This project already has a supervisor. Run again with SEED_SUPERVISOR_EMAIL and SEED_SUPERVISOR_PASSWORD of an active supervisor account.',
      )
    }
    const cred = await signInWithEmailAndPassword(auth, email, password)
    const me = await getDoc(doc(db, 'users', cred.user.uid))
    const p = me.data() as UserProfile | undefined
    if (!p || p.role !== 'SUPERVISOR' || !p.active) throw new Error(`${email} is not an active supervisor.`)
    supervisorCode = p.code
    log(`• Signed in as supervisor ${p.code} (${email})`)
  }

  /* 2. One account per role */
  const existing = await getDocs(collection(db, 'users'))
  const takenCodes = new Set(existing.docs.map((d) => (d.data() as UserProfile).code))
  const takenEmails = new Set(existing.docs.map((d) => (d.data() as UserProfile).email))

  for (const a of ACCOUNTS) {
    const email = `${a.user}@${DOMAIN}`
    if (takenCodes.has(a.code) || takenEmails.has(email)) {
      if (a !== sup || bootstrapped) log(`• ${a.code.padEnd(6)} already exists, kept`)
      continue
    }
    const password = saved[email]?.password ?? newPassword()
    try {
      const { uid } = await ensureAuthUser(second.auth, email, password)
      await updateProfile(second.auth.currentUser!, { displayName: a.name })
      saved[email] = { password, code: a.code, role: a.role, name: a.name }
      saveCredentials()
      const profile: Omit<UserProfile, 'uid'> = {
        name: a.name, email, role: a.role, code: a.code, active: true, createdAt: new Date().toISOString(), createdBy: supervisorCode,
      }
      await setDoc(doc(db, 'users', uid), profile)
      log(`✔ ${a.code.padEnd(6)} ${email}`)
    } catch (e) {
      log(`✖ ${a.code.padEnd(6)} ${email}: ${explain(e)}`)
    } finally {
      await signOut(second.auth).catch(() => undefined)
    }
  }

  /* 3. Warehouse data */
  const metaRef = doc(db, 'meta', 'state')
  const metaSnap = await getDoc(metaRef)
  if (metaSnap.exists() && !FORCE_DATA) {
    log('• Warehouse data already present, kept (use --force-data to replace it with the demonstration dataset)')
  } else {
    const fresh: WarehouseState = initialDemoState()
    runRules(fresh)
    // Existing documents are deleted first: the audit trail is append-only, so an event can be
    // deleted by a supervisor but never overwritten.
    const deletes: DocumentReference[] = []
    const creates: { ref: DocumentReference; data: DocumentData }[] = []
    for (const c of COLLECTIONS) {
      if (metaSnap.exists()) (await getDocs(collection(db, c))).forEach((d) => deletes.push(d.ref))
      for (const d of fresh[c] as { id: string }[]) creates.push({ ref: doc(db, c, d.id), data: JSON.parse(JSON.stringify(d)) })
    }
    for (let i = 0; i < deletes.length; i += 450) {
      const batch = writeBatch(db)
      deletes.slice(i, i + 450).forEach((r) => batch.delete(r))
      await batch.commit()
    }
    for (let i = 0; i < creates.length; i += 450) {
      const batch = writeBatch(db)
      creates.slice(i, i + 450).forEach((w) => batch.set(w.ref, w.data))
      await batch.commit()
    }
    const rev = ((metaSnap.data()?.rev as number | undefined) ?? 0) + 1
    const { version: _v, seededAt, settings, locateTimesMs, counters, kpiStart } = fresh
    await setDoc(metaRef, {
      version: STATE_VERSION, seededAt, settings, locateTimesMs, counters, kpiStart, rev, updatedAt: serverTimestamp(), updatedBy: supervisorCode,
    })
    const n = (c: (typeof COLLECTIONS)[number]) => (fresh[c] as unknown[]).length
    log(
      `✔ Demonstration data loaded: ${n('products')} products, ${n('lots')} lots, ${n('events')} events, ` +
        `${n('alerts')} alerts, ${n('counts')} counts, ${n('notifications')} notifications`,
    )
  }

  /* 4. Summary */
  log()
  log(`Initial accounts (passwords saved in ${CREDENTIALS_FILE}):`)
  for (const a of ACCOUNTS) {
    const email = `${a.user}@${DOMAIN}`
    const pw = saved[email]?.password ?? '(existing account — password not managed by this script)'
    log(`  ${a.code.padEnd(6)} ${a.role.padEnd(12)} ${email.padEnd(32)} ${pw}`)
  }
  log()
  log('Each employee should change their password after the first sign-in (account menu → Change password).')

  await signOut(auth).catch(() => undefined)
  await Promise.all([terminate(main.db), terminate(second.db)])
  await Promise.all([deleteApp(main.app), deleteApp(second.app)])
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(`\n✖ ${explain(e)}`)
    process.exit(1)
  },
)

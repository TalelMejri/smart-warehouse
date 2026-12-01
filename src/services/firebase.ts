/**
 * Firebase initialisation. The web config is public by design (it identifies the project); access is
 * protected by Firebase Authentication and the Firestore security rules in /firestore.rules.
 * Every value can be overridden with VITE_FIREBASE_* variables (see .env.example).
 * `npm run dev:emulator` sets VITE_USE_EMULATORS=1 to run against the local Firebase emulators.
 */
import { initializeApp, getApps, type FirebaseOptions } from 'firebase/app'
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore } from 'firebase/firestore'

const env = import.meta.env

export const firebaseConfig: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY || 'AIzaSyAyVdt-1FY0WJBEMdnlFmNK1WAg7rXQsAk',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || 'test-8f6d7.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID || 'test-8f6d7',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || 'test-8f6d7.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '749627900668',
  appId: env.VITE_FIREBASE_APP_ID || '1:749627900668:web:c1557471d04be5c7600d79',
}

export const usingEmulators = env.VITE_USE_EMULATORS === '1'
const EMULATOR_HOST = env.VITE_EMULATOR_HOST || '127.0.0.1'

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true })

if (usingEmulators) {
  connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true })
  connectFirestoreEmulator(db, EMULATOR_HOST, 8085)
}

let adminAuth: Auth | null = null
/**
 * Separate Firebase app instance used by the supervisor to create employee accounts:
 * creating a user signs that user in, and doing it here keeps the supervisor's own session.
 */
export function employeeAdminAuth(): Auth {
  if (adminAuth) return adminAuth
  const a = getApps().find((x) => x.name === 'employee-admin') ?? initializeApp(firebaseConfig, 'employee-admin')
  adminAuth = getAuth(a)
  if (usingEmulators) connectAuthEmulator(adminAuth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true })
  return adminAuth
}

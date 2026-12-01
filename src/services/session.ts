/**
 * Authentication session: Firebase Auth user + the employee profile (users/{uid}) that carries the role.
 * The profile is watched live, so a role change or a deactivation by the supervisor applies immediately.
 */
import { create } from 'zustand'
import {
  EmailAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, reauthenticateWithCredential, signInWithEmailAndPassword,
  signOut as fbSignOut, updatePassword, updateProfile,
} from 'firebase/auth'
import { doc, getDoc, onSnapshot, writeBatch, type Unsubscribe } from 'firebase/firestore'
import type { UserProfile } from '@/models/types'
import { auth, db } from './firebase'
import { startSync, stopSync } from './sync'
import { useUiStore } from '@/stores/ui'

export type SessionStatus = 'loading' | 'signedOut' | 'signedIn' | 'noProfile' | 'disabled'

interface SessionState {
  status: SessionStatus
  uid: string | null
  email: string | null
  profile: UserProfile | null
}

export const useSession = create<SessionState>(() => ({ status: 'loading', uid: null, email: null, profile: null }))

let unsubProfile: Unsubscribe | null = null
let started = false

/** Starts listening to the Firebase session (called once at app start). */
export function initSession() {
  if (started) return
  started = true
  onAuthStateChanged(auth, (user) => {
    unsubProfile?.()
    unsubProfile = null
    if (!user) {
      stopSync()
      useSession.setState({ status: 'signedOut', uid: null, email: null, profile: null })
      return
    }
    useSession.setState({ status: 'loading', uid: user.uid, email: user.email })
    unsubProfile = onSnapshot(
      doc(db, 'users', user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        // Wait for the server-confirmed profile: the security rules only see committed data.
        if (snap.metadata.hasPendingWrites) return
        if (!snap.exists()) {
          stopSync()
          useSession.setState({ status: 'noProfile', profile: null })
          return
        }
        const profile = { ...(snap.data() as UserProfile), uid: user.uid }
        if (!profile.active) {
          stopSync()
          useSession.setState({ status: 'disabled', profile })
          return
        }
        useUiStore.getState().setOperator(profile.code)
        const wasSignedIn = useSession.getState().status === 'signedIn'
        useSession.setState({ status: 'signedIn', profile })
        if (!wasSignedIn) startSync(profile)
      },
      () => useSession.setState({ status: 'noProfile', profile: null }),
    )
  })
}

export async function signIn(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password)
}

export async function signOut() {
  stopSync()
  await fbSignOut(auth)
}

export async function changePassword(current: string, next: string) {
  const user = auth.currentUser
  if (!user?.email) throw new Error('auth/no-current-user')
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, current))
  await updatePassword(user, next)
}

/** True once the first supervisor account exists (public flag document). */
export async function isBootstrapped(): Promise<boolean> {
  const snap = await getDoc(doc(db, 'meta', 'bootstrap'))
  return snap.exists()
}

/**
 * First-time setup: creates the first account as supervisor (SUP-01). The security rules only allow this
 * while meta/bootstrap does not exist, and the profile and the flag are written in one atomic batch.
 */
export async function bootstrapSupervisor(name: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
  try {
    await updateProfile(cred.user, { displayName: name.trim() })
    const now = new Date().toISOString()
    const profile: Omit<UserProfile, 'uid'> = { name: name.trim(), email: email.trim().toLowerCase(), role: 'SUPERVISOR', code: 'SUP-01', active: true, createdAt: now, createdBy: null }
    const batch = writeBatch(db)
    batch.set(doc(db, 'users', cred.user.uid), profile)
    batch.set(doc(db, 'meta', 'bootstrap'), { uid: cred.user.uid, at: now })
    await batch.commit()
  } catch (e) {
    await cred.user.delete().catch(() => undefined)
    throw e
  }
}

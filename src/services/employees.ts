/**
 * Employee accounts (supervisor only — enforced by the Firestore rules on users/{uid}).
 * Accounts are never deleted: deactivating one blocks every read and write immediately,
 * while the history recorded under the employee's operator code stays intact.
 */
import { create } from 'zustand'
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth'
import { collection, doc, onSnapshot, setDoc, updateDoc, type Unsubscribe } from 'firebase/firestore'
import type { UserProfile } from '@/models/types'
import { nextCode, type StaffRole } from '@/auth/roles'
import { auth, db, employeeAdminAuth } from './firebase'

export const useEmployees = create<{ list: UserProfile[]; loaded: boolean }>(() => ({ list: [], loaded: false }))

let unsub: Unsubscribe | null = null
let subscribers = 0

/** Live list of employees while at least one component needs it. */
export function watchEmployees(): () => void {
  subscribers++
  if (!unsub) {
    unsub = onSnapshot(collection(db, 'users'), (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id })).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
      useEmployees.setState({ list, loaded: true })
    })
  }
  return () => {
    subscribers--
    if (subscribers === 0) {
      unsub?.()
      unsub = null
    }
  }
}

export async function createEmployee(input: { name: string; email: string; password: string; role: StaffRole }, createdBy: string) {
  const adminAuth = employeeAdminAuth()
  const cred = await createUserWithEmailAndPassword(adminAuth, input.email.trim(), input.password)
  try {
    const profile: Omit<UserProfile, 'uid'> = {
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      role: input.role,
      code: nextCode(input.role, useEmployees.getState().list.map((u) => u.code)),
      active: true,
      createdAt: new Date().toISOString(),
      createdBy,
    }
    await setDoc(doc(db, 'users', cred.user.uid), profile)
    return profile
  } catch (e) {
    await cred.user.delete().catch(() => undefined)
    throw e
  } finally {
    await signOut(adminAuth).catch(() => undefined)
  }
}

/** Changing the role assigns a new operator code (the prefix encodes the role); past events keep the old code. */
export async function updateEmployee(uid: string, patch: { name?: string; role?: StaffRole; active?: boolean }) {
  const current = useEmployees.getState().list.find((u) => u.uid === uid)
  const data: Partial<UserProfile> = {}
  if (patch.name !== undefined) data.name = patch.name.trim()
  if (patch.active !== undefined) data.active = patch.active
  if (patch.role && patch.role !== current?.role) {
    data.role = patch.role
    data.code = nextCode(patch.role, useEmployees.getState().list.map((u) => u.code))
  }
  await updateDoc(doc(db, 'users', uid), data)
}

export const sendPasswordReset = (email: string) => sendPasswordResetEmail(auth, email)

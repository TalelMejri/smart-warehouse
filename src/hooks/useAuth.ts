import { useSession } from '@/services/session'
import { can, type Action } from '@/auth/roles'

export const useProfile = () => useSession((s) => s.profile)
export const useRole = () => useSession((s) => s.profile?.role ?? null)

/** Whether the signed-in employee may perform an action (mirrors the store and the Firestore rules). */
export function useCan() {
  const role = useRole()
  return (action: Action) => can(role, action)
}

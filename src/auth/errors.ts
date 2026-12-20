import type { TFunction } from '@/i18n'

/** At least 8 characters, with at least one letter and one digit. */
export const isStrongPassword = (p: string) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p)

export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

/** Translated message for a Firebase Auth / Firestore error. */
export function authErrorMessage(e: unknown, t: TFunction): string {
  const code = (e as { code?: string })?.code ?? (e as Error)?.message ?? 'unknown'
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-login-credentials':
      return t('auth.errors.invalid')
    case 'auth/too-many-requests':
      return t('auth.errors.tooMany')
    case 'auth/network-request-failed':
    case 'unavailable':
      return t('auth.errors.network')
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return t('auth.errors.weak')
    case 'auth/email-already-in-use':
      return t('auth.errors.emailInUse')
    case 'auth/invalid-email':
      return t('auth.errors.invalidEmail')
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return t('auth.errors.notEnabled')
    case 'permission-denied':
      return t('data.denied')
    default:
      return t('auth.errors.generic', { code })
  }
}

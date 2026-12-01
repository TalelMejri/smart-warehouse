/**
 * Roles and permissions. The same table drives the navigation, the route guards and the
 * operation checks in the store; firestore.rules enforces the security-relevant part server-side.
 */
import type { Category, Role } from '@/models/types'

export type StaffRole = Exclude<Role, 'SYSTEM'>

export const STAFF_ROLES: StaffRole[] = ['SUPERVISOR', 'STOREKEEPER', 'QC_INSPECTOR', 'PRODUCTION', 'SHIPPING']

/** Operator-code prefix of each role (QC-01, WH-02, …). The prefix encodes the role. */
export const ROLE_PREFIX: Record<StaffRole, string> = {
  SUPERVISOR: 'SUP',
  STOREKEEPER: 'WH',
  QC_INSPECTOR: 'QC',
  PRODUCTION: 'PRD',
  SHIPPING: 'SHP',
}

export function roleOfCode(code: string | null | undefined): Role | null {
  if (!code) return null
  if (code === 'SYSTEM') return 'SYSTEM'
  const prefix = code.split('-')[0]
  return (Object.keys(ROLE_PREFIX) as StaffRole[]).find((r) => ROLE_PREFIX[r] === prefix) ?? null
}

/** Next free operator code for a role, e.g. QC-03. */
export function nextCode(role: StaffRole, taken: string[]): string {
  const prefix = ROLE_PREFIX[role]
  const used = taken.filter((c) => c.startsWith(prefix + '-')).map((c) => Number(c.slice(prefix.length + 1)) || 0)
  return `${prefix}-${String(Math.max(0, ...used) + 1).padStart(2, '0')}`
}

/** Operations and who may perform them. */
export type Action =
  | 'registerProduct'
  | 'receive'
  | 'qcDecision'
  | 'putaway'
  | 'moveMaterial'
  | 'moveFinished'
  | 'pick'
  | 'supply'
  | 'dispatch'
  | 'returnScrap'
  | 'count'
  | 'adjust'
  | 'manageAlerts'
  | 'settings'
  | 'labels'
  | 'employees'
  | 'reset'

export const ACTION_ROLES: Record<Action, StaffRole[]> = {
  registerProduct: ['SUPERVISOR', 'STOREKEEPER'],
  receive: ['SUPERVISOR', 'STOREKEEPER', 'PRODUCTION'],
  qcDecision: ['QC_INSPECTOR'],
  putaway: ['SUPERVISOR', 'STOREKEEPER'],
  moveMaterial: ['SUPERVISOR', 'STOREKEEPER', 'PRODUCTION'],
  moveFinished: ['SUPERVISOR', 'STOREKEEPER', 'SHIPPING'],
  pick: ['SUPERVISOR', 'PRODUCTION'],
  supply: ['SUPERVISOR', 'PRODUCTION'],
  dispatch: ['SUPERVISOR', 'SHIPPING'],
  returnScrap: ['SUPERVISOR', 'STOREKEEPER'],
  count: ['SUPERVISOR', 'STOREKEEPER'],
  adjust: ['SUPERVISOR'],
  manageAlerts: ['SUPERVISOR'],
  settings: ['SUPERVISOR'],
  labels: ['SUPERVISOR', 'STOREKEEPER'],
  employees: ['SUPERVISOR'],
  reset: ['SUPERVISOR'],
}

export const can = (role: Role | null | undefined, action: Action) => !!role && role !== 'SYSTEM' && ACTION_ROLES[action].includes(role)

/** Moving a lot between locations: materials by production/storekeepers, finished goods by shipping/storekeepers. */
export const moveAction = (category: Category | undefined): Action => (category === 'FINISHED' ? 'moveFinished' : 'moveMaterial')

/** Pages each role may open. `null` = every signed-in employee. */
export const PAGE_ROLES: Record<string, StaffRole[] | null> = {
  '/map': null,
  '/help': null,
  '/scan': null,
  '/products': null,
  '/lots': null,
  '/overview': ['SUPERVISOR'],
  '/inventory': ['SUPERVISOR', 'STOREKEEPER', 'PRODUCTION', 'SHIPPING'],
  '/quality': ['SUPERVISOR', 'QC_INSPECTOR'],
  '/abc': ['SUPERVISOR', 'STOREKEEPER', 'SHIPPING'],
  '/labels': ['SUPERVISOR', 'STOREKEEPER'],
  '/alerts': ['SUPERVISOR'],
  '/audit': ['SUPERVISOR'],
  '/employees': ['SUPERVISOR'],
  '/impact': ['SUPERVISOR'],
  '/process': ['SUPERVISOR'],
  '/rationale': ['SUPERVISOR'],
}

/** Whether a role may open a path (first path segment decides). */
export function canOpen(role: StaffRole | null | undefined, path: string): boolean {
  if (!role) return false
  const key = '/' + (path.split('/')[1] ?? '')
  const allowed = PAGE_ROLES[key]
  return allowed === undefined ? true : allowed === null || allowed.includes(role)
}

/** Inventory tabs per role (first tab = default). */
export const INVENTORY_TABS: Record<StaffRole, string[]> = {
  SUPERVISOR: ['stock', 'putaway', 'receive', 'register', 'transfer', 'pick', 'exit', 'count'],
  STOREKEEPER: ['putaway', 'stock', 'receive', 'register', 'transfer', 'exit', 'count'],
  PRODUCTION: ['pick', 'stock', 'receive', 'transfer'],
  SHIPPING: ['exit', 'stock', 'transfer'],
  QC_INSPECTOR: [],
}

/** Landing page after sign-in. */
export const ROLE_HOME: Record<StaffRole, string> = {
  SUPERVISOR: '/overview',
  STOREKEEPER: '/inventory?tab=putaway',
  QC_INSPECTOR: '/quality',
  PRODUCTION: '/inventory?tab=pick',
  SHIPPING: '/inventory?tab=exit',
}

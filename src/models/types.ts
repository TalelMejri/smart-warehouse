/**
 * Domain model of the Smart Warehouse prototype.
 * Every page reads from and writes to one centralized state built from these types.
 */

export type Category = 'RAW_MATERIAL' | 'PACKAGING' | 'FINISHED'
export type Unit = 'kg' | 'pcs' | 'L' | 'roll' | 'bag' | 'drum'

/** ABC class by rotation (number of picks): A = fast movers, C = slow movers. */
export type AbcClass = 'A' | 'B' | 'C'

/** Quality status of a lot. Only APPROVED (and not expired) lots may leave the warehouse. */
export type QcStatus = 'PENDING_QC' | 'APPROVED' | 'REJECTED' | 'EXPIRED'

/** Physical stock status of a lot record. */
export type StockStatus = 'IN_STOCK' | 'STAGED' | 'CONSUMED' | 'DISPATCHED' | 'SCRAPPED' | 'RETURNED'

/**
 * QCQ = QC quarantine (every receipt lands here), RM = raw materials & packaging,
 * FGA/FGB/FGC = finished goods by ABC class (A closest to the dispatch door),
 * PCK = production picking (staging), RET = returns & rejected.
 */
export type ZoneCode = 'QCQ' | 'RM' | 'FGA' | 'FGB' | 'FGC' | 'PCK' | 'RET'

export type Role =
  | 'QC_INSPECTOR'
  | 'STOREKEEPER'
  | 'SUPERVISOR'
  | 'PRODUCTION'
  | 'SHIPPING'
  | 'SYSTEM'

export interface Operator {
  id: string
  role: Role
}

export interface Product {
  id: string
  name: string
  category: Category
  unit: Unit
  supplier: string
  /** Below this available quantity a LOW_STOCK alert is raised. */
  minStock: number
  /** Shelf life used to propose an expiry date at reception; null = no expiry. */
  shelfLifeDays: number | null
  /**
   * Picks (customer dispatches) over the 12 months before go-live, taken from the ERP sales history.
   * Live DISPATCH events are added on top to compute the ABC class. Undefined = new product.
   */
  baselinePicks?: number
  /** Unit cost in TND (from the ERP). Used by the count plan's stock-value factor and the value-at-risk KPIs. */
  unitCost?: number
  createdAt: string
  /** Optional grouping tag (records created by earlier versions may carry one). */
  tag?: string
}

/** Signed-in employee (Firestore `users/{uid}`). The code is recorded as operator in every event. */
export interface UserProfile {
  uid: string
  name: string
  email: string
  role: Exclude<Role, 'SYSTEM'>
  /** Operator code, e.g. QC-01. The prefix encodes the role. */
  code: string
  active: boolean
  createdAt: string
  createdBy: string | null
}

export type NotificationType = 'QC_REQUIRED' | 'PUTAWAY' | 'RETURN' | 'READY_TO_SHIP'

/** Task notification sent to every employee of a role (e.g. storekeepers after a QC decision). */
export interface AppNotification {
  id: string
  ts: string
  type: NotificationType
  /** Role that must act. */
  role: Exclude<Role, 'SYSTEM'>
  lotId: string
  productId: string
  /** Message parameters (lot, product, location…). */
  params: Record<string, string>
  status: 'OPEN' | 'DONE'
  doneAt: string | null
  doneBy: string | null
  /** Operator codes that have read it. */
  readBy: string[]
  createdBy: string
  tag?: string
}

export interface Lot {
  /** Unique record ID (also the lot number for original lots; sub-lots use LOT-001.1). */
  id: string
  lotNumber: string
  productId: string
  supplier: string
  receivedAt: string
  manufacturedAt: string | null
  expiryDate: string | null
  quantity: number
  initialQuantity: number
  shelfId: string | null
  position: number | null
  qcStatus: QcStatus
  stockStatus: StockStatus
  parentLotId: string | null
  qcBy: string | null
  qcAt: string | null
  /** Manufacturing order / customer order reference. */
  reference: string | null
  note: string | null
  tag?: string
}

export interface ZoneDef {
  code: ZoneCode
  racks: number
  levels: number
  positions: number
  /** CSS color token for the zone. */
  color: string
  /** Accepted product categories (placement rule). */
  categories: Category[]
  /** Accepted QC statuses (placement rule). */
  qc: QcStatus[]
  /** Finished-goods zones: the ABC class this zone is reserved for (slotting, not a hard rule). */
  abc?: AbcClass
}

export interface Shelf {
  id: string
  zone: ZoneCode
  rack: number
  level: number
  positions: number
}

export type EventType =
  | 'RECEIPT'
  | 'QC_DECISION'
  | 'PUTAWAY'
  | 'TRANSFER'
  | 'PRODUCTION_PICK'
  | 'PRODUCTION_SUPPLY'
  | 'DISPATCH'
  | 'RETURN_TO_SUPPLIER'
  | 'SCRAP'
  | 'ADJUSTMENT'
  | 'CYCLE_COUNT'
  | 'EXPIRY_FLAG'
  | 'BLOCKED'
  | 'FIFO_OVERRIDE'
  | 'PRODUCT_REGISTERED'
  | 'ALERT_RESOLVED'
  | 'SCENARIO_RESET'
  | 'SYSTEM_RESET'

export type EventStatus = 'COMPLETED' | 'BLOCKED' | 'WARNING'

/** One record of the digital audit trail. Stock movements are a subset of these events. */
export interface WarehouseEvent {
  id: string
  ts: string
  type: EventType
  operatorId: string
  productId: string | null
  lotId: string | null
  from: string | null
  to: string | null
  quantity: number | null
  previousValue: string | null
  newValue: string | null
  reason: string | null
  reference: string | null
  status: EventStatus
  tag?: string
}

export type AlertType =
  | 'EXPIRED'
  | 'EXPIRING_SOON'
  | 'LOW_STOCK'
  | 'MISSING_LOCATION'
  | 'PENDING_QC'
  | 'REJECTED'
  | 'FIFO_VIOLATION'
  | 'STOCK_DISCREPANCY'

export type Severity = 'CRITICAL' | 'WARNING' | 'INFO'

export interface Alert {
  id: string
  /** Deterministic condition key, e.g. EXPIRED:LOT-008. */
  key: string
  type: AlertType
  severity: Severity
  productId: string | null
  lotId: string | null
  createdAt: string
  status: 'OPEN' | 'RESOLVED'
  resolvedAt: string | null
  resolvedBy: string | null
  resolution: 'MANUAL' | 'AUTO' | null
  note: string | null
  /** For manually resolved rule alerts: true once the underlying condition disappeared. */
  conditionCleared: boolean
  data: Record<string, string | number>
  tag?: string
}

/**
 * Why a location was counted. RECOUNT / OVERDUE / EXPIRY are mandatory triggers of the daily count plan,
 * RISK = selected by its risk score, RANDOM = the daily random check, MANUAL = counted outside the plan.
 */
export type CountTrigger = 'RECOUNT' | 'OVERDUE' | 'EXPIRY' | 'RISK' | 'RANDOM' | 'MANUAL'

/** Root cause chosen by the supervisor when a confirmed discrepancy is adjusted (feeds the Pareto chart). */
export type AdjustCause = 'MISSED_SCAN' | 'WRONG_LOCATION' | 'DAMAGE' | 'EXPIRED_DISPOSED' | 'UNRECORDED_RETURN' | 'OTHER'

/**
 * MATCH = physical = digital. DISCREPANCY = difference, open. CLEARED = a recount by another operator matched the
 * system, so the first count was a counting error. ADJUSTED = confirmed by a recount and corrected by a supervisor.
 */
export type CountStatus = 'MATCH' | 'DISCREPANCY' | 'CLEARED' | 'ADJUSTED'

export interface CycleCount {
  id: string
  lotId: string
  ts: string
  operatorId: string
  digitalQty: number
  physicalQty: number
  diff: number
  status: CountStatus
  /** Location counted (shelf + position) at count time. */
  location?: string | null
  trigger?: CountTrigger
  /** Root cause, set when the discrepancy was adjusted. */
  cause?: AdjustCause
  tag?: string
}

export interface Settings {
  expiryCriticalDays: number
  expiryWarningDays: number
  pendingQcMaxHours: number
  /** Base URL encoded in QR labels; empty = current page URL. */
  qrBaseUrl: string
  /** Locations to count per day in the risk-based count plan (optional in databases created before it). */
  countPerDay?: number
  /** Every location must be verified at least once in this many days (replaces the six-monthly inventory). */
  countMaxDays?: number
}

export interface KpiValues {
  inventoryAccuracy: number | null
  avgLocateSeconds: number | null
  traceability: number
  qcCompliance: number
  expiryDetection: number | null
  paperMovements: number
  digitalMovements: number
  discrepancies: number
  occupancy: number
}

export interface WarehouseState {
  version: number
  seededAt: string
  products: Product[]
  lots: Lot[]
  events: WarehouseEvent[]
  alerts: Alert[]
  counts: CycleCount[]
  notifications: AppNotification[]
  settings: Settings
  /** Durations (ms) measured between starting a search and seeing the location on the map. */
  locateTimesMs: number[]
  counters: { event: number; lot: number; alert: number; count: number; notification: number }
  kpiStart: KpiValues | null
  /** Revision of the shared database state (optimistic concurrency between users). */
  rev: number
}

export type BlockReason =
  | 'NOT_IN_STOCK'
  | 'NO_QUANTITY'
  | 'PENDING_QC'
  | 'REJECTED'
  | 'EXPIRED'
  | 'NO_LOCATION'
  | 'WRONG_FLOW'

export type PlacementIssue = 'OCCUPIED' | 'ZONE_CATEGORY' | 'ZONE_QC' | 'SAME_LOCATION' | 'UNKNOWN_SHELF'

/** Result of a store operation. `code` maps to an i18n message under `ops.`. */
export interface OpResult<T = unknown> {
  ok: boolean
  code: string
  params?: Record<string, string | number>
  reasons?: BlockReason[]
  data?: T
}

export type ExitType = 'DISPATCH' | 'RETURN_TO_SUPPLIER' | 'SCRAP'

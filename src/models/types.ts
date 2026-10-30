/**
 * Domain model of the Smart Warehouse prototype.
 * Every page reads from and writes to one centralized state built from these types.
 */

export type Category = 'RAW_MATERIAL' | 'PACKAGING' | 'SEMI_FINISHED' | 'FINISHED'
export type Unit = 'kg' | 'pcs' | 'L' | 'roll'

/** Quality status of a lot. Only APPROVED (and not expired) lots may leave the warehouse. */
export type QcStatus = 'PENDING_QC' | 'APPROVED' | 'REJECTED' | 'EXPIRED'

/** Physical stock status of a lot record. */
export type StockStatus = 'IN_STOCK' | 'STAGED' | 'CONSUMED' | 'DISPATCHED' | 'SCRAPPED' | 'RETURNED'

export type ZoneCode = 'REC' | 'INS' | 'QCQ' | 'RM' | 'SF' | 'FG' | 'RET' | 'PCK'

export type Role =
  | 'RECEIVING'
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
  createdAt: string
  /** Scenario tag — records created by a Simulation Lab scenario. */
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
  /** Manufacturing order / customer order reference (simulated). */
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
  | 'INSPECTION'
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
  | 'ERP_EXPORT'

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
  /** Set when the simulated ERP bridge exported this event. */
  exportedAt?: string | null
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

export interface CycleCount {
  id: string
  lotId: string
  ts: string
  operatorId: string
  digitalQty: number
  physicalQty: number
  diff: number
  status: 'MATCH' | 'DISCREPANCY' | 'ADJUSTED'
  tag?: string
}

export interface Settings {
  expiryCriticalDays: number
  expiryWarningDays: number
  pendingQcMaxHours: number
  /** Base URL encoded in QR labels; empty = current page URL. */
  qrBaseUrl: string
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
  settings: Settings
  /** Durations (ms) measured between starting a search and seeing the location on the map. */
  locateTimesMs: number[]
  counters: { event: number; lot: number; alert: number; count: number }
  kpiStart: KpiValues | null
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

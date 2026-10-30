import type { Component } from 'vue'
import {
  PackagePlus, ClipboardCheck, ShieldCheck, Warehouse, ArrowRightLeft, ClipboardList, Factory, Truck, Undo2, Trash2, Scale, Hash,
  Hourglass, Ban, ListOrdered, Tag, CheckCheck, RotateCcw, Network,
} from 'lucide-vue-next'
import type { EventType } from '@/models/types'

export const EVENT_ICON: Record<EventType, Component> = {
  RECEIPT: PackagePlus,
  INSPECTION: ClipboardCheck,
  QC_DECISION: ShieldCheck,
  PUTAWAY: Warehouse,
  TRANSFER: ArrowRightLeft,
  PRODUCTION_PICK: ClipboardList,
  PRODUCTION_SUPPLY: Factory,
  DISPATCH: Truck,
  RETURN_TO_SUPPLIER: Undo2,
  SCRAP: Trash2,
  ADJUSTMENT: Scale,
  CYCLE_COUNT: Hash,
  EXPIRY_FLAG: Hourglass,
  BLOCKED: Ban,
  FIFO_OVERRIDE: ListOrdered,
  PRODUCT_REGISTERED: Tag,
  ALERT_RESOLVED: CheckCheck,
  SCENARIO_RESET: RotateCcw,
  SYSTEM_RESET: RotateCcw,
  ERP_EXPORT: Network,
}

export const EVENT_TONE: Partial<Record<EventType, string>> = {
  BLOCKED: 'bg-crit text-white',
  EXPIRY_FLAG: 'bg-[#3b1d1a] text-white',
  FIFO_OVERRIDE: 'bg-warn-500 text-white',
  QC_DECISION: 'bg-forest text-white',
  DISPATCH: 'bg-info text-white',
  PRODUCTION_SUPPLY: 'bg-[#73559e] text-white',
  PRODUCTION_PICK: 'bg-[#73559e]/15 text-[#5b3f86]',
}

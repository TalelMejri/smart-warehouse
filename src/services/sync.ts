/**
 * Firestore ⇄ warehouse store synchronisation.
 *
 * Reading: live listeners on every collection keep an in-memory copy of the database; the warehouse
 * store is rebuilt from it whenever another user changes something (no local change pending).
 *
 * Writing: every store action produces a new snapshot; the difference with the previous snapshot is
 * written in ONE Firestore transaction that also increments meta/state.rev. A transaction is accepted
 * only if the revision it was computed from is still current, so two people can never silently
 * overwrite each other: the second one gets "data changed, try again" and sees the fresh state.
 */
import { create } from 'zustand'
import {
  collection, doc, getDocs, onSnapshot, runTransaction, serverTimestamp, writeBatch, type DocumentData, type Unsubscribe,
} from 'firebase/firestore'
import type { UserProfile, WarehouseState } from '@/models/types'
import { emptyState, STATE_VERSION } from '@/data/seed'
import { initialDemoState, warehouse } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { t } from '@/i18n'
import { db } from './firebase'

const COLLECTIONS = ['products', 'lots', 'events', 'alerts', 'counts', 'notifications'] as const
type Col = (typeof COLLECTIONS)[number]

type MetaDoc = Pick<WarehouseState, 'version' | 'seededAt' | 'settings' | 'locateTimesMs' | 'counters' | 'kpiStart' | 'rev'>

export type SyncPhase = 'idle' | 'loading' | 'ready' | 'empty' | 'error'
export const useSync = create<{ phase: SyncPhase; error: string | null; busy: boolean }>(() => ({ phase: 'idle', error: null, busy: false }))

let unsubs: Unsubscribe[] = []
let maps: Record<Col, Map<string, DocumentData>> = freshMaps()
let meta: MetaDoc | null = null
let loaded = new Set<string>()
let pending = 0
let expectedRev = 0
let queue: Promise<unknown> = Promise.resolve()
let operator = 'SYSTEM'
let rebuildScheduled = false

function freshMaps() {
  return Object.fromEntries(COLLECTIONS.map((c) => [c, new Map<string, DocumentData>()])) as Record<Col, Map<string, DocumentData>>
}

const metaOf = (s: WarehouseState): MetaDoc => ({
  version: s.version, seededAt: s.seededAt, settings: s.settings, locateTimesMs: s.locateTimesMs, counters: s.counters, kpiStart: s.kpiStart, rev: s.rev,
})

let retries = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined

export function startSync(profile: UserProfile) {
  stopSync()
  operator = profile.code
  useSync.setState({ phase: 'loading', error: null })
  warehouse.api.setCommitHandler(commit)
  // A listener stops on error (e.g. a profile change still propagating): restart a few times before giving up.
  const onError = (e: Error) => {
    if (retries < 4) {
      retries++
      clearTimeout(retryTimer)
      retryTimer = setTimeout(() => startSync(profile), 800 * retries)
      return
    }
    useSync.setState({ phase: 'error', error: e.message })
  }
  for (const c of COLLECTIONS) {
    unsubs.push(
      onSnapshot(
        collection(db, c),
        (snap) => {
          for (const ch of snap.docChanges()) {
            if (ch.type === 'removed') maps[c].delete(ch.doc.id)
            else maps[c].set(ch.doc.id, ch.doc.data())
          }
          loaded.add(c)
          scheduleRebuild()
        },
        onError,
      ),
    )
  }
  unsubs.push(
    onSnapshot(
      doc(db, 'meta', 'state'),
      (snap) => {
        meta = snap.exists() ? (snap.data() as MetaDoc) : null
        loaded.add('meta')
        scheduleRebuild()
      },
      onError,
    ),
  )
}

export function stopSync() {
  clearTimeout(retryTimer)
  unsubs.forEach((u) => u())
  unsubs = []
  maps = freshMaps()
  meta = null
  loaded = new Set()
  pending = 0
  warehouse.api.setCommitHandler(null)
  if (useSync.getState().phase !== 'idle') {
    useSync.setState({ phase: 'idle', error: null, busy: false })
    // Back to the local preview dataset while signed out.
    warehouse.api.load(initialDemoState(), 'preview')
  }
}

function scheduleRebuild() {
  if (rebuildScheduled) return
  rebuildScheduled = true
  queueMicrotask(() => {
    rebuildScheduled = false
    rebuild()
  })
}

const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id, undefined, { numeric: true })
const byTs = (a: { ts: string; id: string }, b: { ts: string; id: string }) => a.ts.localeCompare(b.ts) || a.id.localeCompare(b.id)

function rebuild() {
  if (loaded.size < COLLECTIONS.length + 1 || pending > 0) return
  if (!meta) {
    retries = 0
    warehouse.api.load(emptyState(), 'remote')
    useSync.setState({ phase: 'empty' })
    return
  }
  const list = <T,>(c: Col) => [...maps[c].values()] as T[]
  const state: WarehouseState = {
    ...emptyState(),
    ...meta,
    counters: { ...emptyState().counters, ...meta.counters },
    products: list<WarehouseState['products'][number]>('products').sort(byId),
    lots: list<WarehouseState['lots'][number]>('lots').sort(byId),
    events: list<WarehouseState['events'][number]>('events').sort(byTs),
    alerts: list<WarehouseState['alerts'][number]>('alerts').sort(byId),
    counts: list<WarehouseState['counts'][number]>('counts').sort(byId),
    notifications: list<WarehouseState['notifications'][number]>('notifications').sort(byTs),
  }
  expectedRev = meta.rev ?? 0
  retries = 0
  warehouse.api.load(state, 'remote')
  useSync.setState({ phase: 'ready', error: null })
}

interface Op {
  col: Col
  id: string
  data: DocumentData | null
}

/** Documents that differ between two snapshots (added/changed → data, removed → null). */
function diff(prev: WarehouseState, next: WarehouseState): Op[] {
  const ops: Op[] = []
  for (const c of COLLECTIONS) {
    const before = new Map((prev[c] as { id: string }[]).map((d) => [d.id, JSON.stringify(d)]))
    const after = new Set<string>()
    for (const d of next[c] as { id: string }[]) {
      after.add(d.id)
      const json = JSON.stringify(d)
      if (before.get(d.id) !== json) ops.push({ col: c, id: d.id, data: JSON.parse(json) })
    }
    for (const id of before.keys()) if (!after.has(id)) ops.push({ col: c, id, data: null })
  }
  return ops
}

class ConflictError extends Error {}

function reportFailure(e: unknown) {
  const code = (e as { code?: string })?.code ?? ''
  const key = e instanceof ConflictError ? 'data.conflict' : code === 'permission-denied' ? 'data.denied' : 'data.saveFailed'
  useUiStore.getState().notify('error', t(key), e instanceof ConflictError ? undefined : (e as Error)?.message)
}

/** Commit handler installed on the warehouse store. */
function commit(prev: WarehouseState, next: WarehouseState, kind: 'action' | 'reset') {
  if (kind === 'reset') return void seedAll(next)
  const ops = diff(prev, next)
  const metaChanged = JSON.stringify(metaOf(prev)) !== JSON.stringify(metaOf(next))
  if (!ops.length && !metaChanged) return
  if (ops.length > 480) {
    useUiStore.getState().notify('error', t('data.saveFailed'), 'Too many changes in one operation.')
    return
  }
  const base = expectedRev
  expectedRev = base + 1
  pending++
  queue = queue
    .then(() =>
      runTransaction(db, async (tx) => {
        const ref = doc(db, 'meta', 'state')
        const snap = await tx.get(ref)
        const rev = (snap.data()?.rev as number | undefined) ?? -1
        if (rev !== base) throw new ConflictError()
        tx.set(ref, { ...metaOf(next), rev: base + 1, updatedAt: serverTimestamp(), updatedBy: operator })
        for (const op of ops) {
          const r = doc(db, op.col, op.id)
          if (op.data) tx.set(r, op.data)
          else tx.delete(r)
        }
      }),
    )
    .catch(reportFailure)
    .finally(() => {
      pending--
      if (pending === 0) scheduleRebuild()
    })
}

/**
 * Loads the demonstration dataset into the database (supervisor): clears every collection, then writes.
 * Deleting first matters: events are append-only in firestore.rules (a supervisor may delete one but
 * nobody may overwrite one), so writing EV-00001 over an existing EV-00001 would be refused.
 */
async function seedAll(fresh: WarehouseState) {
  pending++
  useSync.setState({ busy: true })
  try {
    const deletes: ReturnType<typeof doc>[] = []
    const creates: { ref: ReturnType<typeof doc>; data: DocumentData }[] = []
    for (const c of COLLECTIONS) {
      ;(await getDocs(collection(db, c))).forEach((d) => deletes.push(d.ref))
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
    const rev = (meta?.rev ?? 0) + 1
    const batch = writeBatch(db)
    batch.set(doc(db, 'meta', 'state'), { ...metaOf(fresh), version: STATE_VERSION, rev, updatedAt: serverTimestamp(), updatedBy: operator })
    await batch.commit()
    useUiStore.getState().notify('success', t('data.seeded'))
  } catch (e) {
    reportFailure(e)
  } finally {
    pending--
    useSync.setState({ busy: false })
    scheduleRebuild()
  }
}

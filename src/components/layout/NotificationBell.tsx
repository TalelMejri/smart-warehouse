import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Bell, CheckCheck, PackageCheck, ShieldQuestion, Truck, Undo2, type LucideIcon } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { AppNotification, NotificationType } from '@/models/types'
import { useWarehouseStore, warehouse } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useProfile } from '@/hooks/useAuth'
import { canOpen } from '@/auth/roles'
import { useFormat } from '@/hooks/useFormat'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const ICON: Record<NotificationType, LucideIcon> = { QC_REQUIRED: ShieldQuestion, PUTAWAY: PackageCheck, RETURN: Undo2, READY_TO_SHIP: Truck }
const TONE: Record<NotificationType, string> = {
  QC_REQUIRED: 'bg-warn-100 text-warn',
  PUTAWAY: 'bg-green-100 text-green-700',
  RETURN: 'bg-crit-100 text-crit',
  READY_TO_SHIP: 'bg-info-50 text-info',
}

/** Where the task is done. */
function targetOf(n: AppNotification): string {
  if (n.type === 'QC_REQUIRED') return `/quality?lot=${n.lotId}`
  if (n.type === 'READY_TO_SHIP') return `/inventory?tab=exit&lot=${n.lotId}`
  return `/inventory?tab=putaway&lot=${n.lotId}`
}

/** Open tasks for the signed-in employee's role (supervisors see every role). */
export function useMyNotifications() {
  const wh = useWarehouseStore()
  const profile = useProfile()
  const mine = wh.notifications
    .filter((n) => n.status === 'OPEN' && profile && (profile.role === 'SUPERVISOR' || n.role === profile.role))
    .sort((a, b) => b.ts.localeCompare(a.ts))
  const unread = profile ? mine.filter((n) => !n.readBy.includes(profile.code)) : []
  return { mine, unread }
}

export function useNotificationText() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  return (n: AppNotification) => {
    // While a storage task is open, show the position that is free right now (another lot may have taken the first one).
    const lot = wh.lot(n.lotId)
    const live = n.status === 'OPEN' && (n.type === 'PUTAWAY' || n.type === 'RETURN') && lot ? wh.storageFor(lot) : null
    const location = live ? `${live.shelf}-P${live.position}` : n.params.location ?? '—'
    return t(`notif.msg.${n.type}`, { lot: n.lotId, product: wh.product(n.productId)?.name ?? n.productId, location })
  }
}

/**
 * Real-time task notifications: a toast appears when another employee creates a task for my role
 * (e.g. a QC decision tells storekeepers to put the lot away), and the bell lists open tasks.
 */
export function NotificationBell() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const profile = useProfile()
  const notify = useUiStore((s) => s.notify)
  const f = useFormat()
  const text = useNotificationText()
  const { mine, unread } = useMyNotifications()
  const [open, setOpen] = useState(false)

  // Toast for tasks that arrive while the app is open (not for the ones already there at sign-in).
  const seen = useRef<Set<string> | null>(null)
  useEffect(() => {
    const ids = new Set(mine.map((n) => n.id))
    if (seen.current === null) {
      if (warehouse.api.source === 'remote') seen.current = ids
      return
    }
    for (const n of mine) if (!seen.current.has(n.id) && n.createdBy !== profile?.code) notify('info', t('notif.newTask'), text(n), 8000)
    seen.current = ids
  }, [mine, profile, notify, t, text])

  if (!profile) return null

  function go(n: AppNotification) {
    warehouse.api.markNotificationRead(n.id, profile!.code)
    setOpen(false)
    const to = targetOf(n)
    navigate(canOpen(profile!.role, to.split('?')[0]) ? to : `/lots/${n.lotId}`)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" size="sm" className="relative px-2" aria-label={`${t('notif.title')} (${unread.length})`}>
          <Bell className="size-4" />
          {unread.length > 0 && (
            <span className="code absolute -end-1.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-crit-500 px-1 text-[10.5px] leading-[18px] font-semibold text-white">
              {unread.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,400px)] p-0">
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <span className="text-sm font-semibold">{t('notif.title')}</span>
          <span className="code rounded-xs bg-canvas px-1.5 text-[11px] text-ink-2">{mine.length}</span>
          {unread.length > 0 && (
            <button className="link ms-auto text-[12.5px]" onClick={() => warehouse.api.markAllNotificationsRead(unread.map((n) => n.id), profile.code)}>
              <CheckCheck className="me-1 inline size-3.5" />
              {t('notif.markAll')}
            </button>
          )}
        </div>
        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
          {mine.map((n) => {
            const Icon = ICON[n.type]
            const isUnread = !n.readBy.includes(profile.code)
            return (
              <li key={n.id}>
                <button className={cn('flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-canvas', isUnread && 'bg-green-50/50')} onClick={() => go(n)}>
                  <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full', TONE[n.type])}>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-[13px] leading-snug', isUnread ? 'font-medium text-ink' : 'text-ink-2')}>{text(n)}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11.5px] text-ink-3">
                      <span className="code">{f.dateTime(n.ts)}</span>
                      {profile.role === 'SUPERVISOR' && <span>{t('notif.forRole', { role: t(`role.${n.role}`) })}</span>}
                      <span className="font-medium text-green-700">{t(`notif.action.${n.type}`)} →</span>
                    </span>
                  </span>
                  {isUnread && <span className="mt-2 size-2 shrink-0 rounded-full bg-crit-500" aria-hidden="true" />}
                </button>
              </li>
            )
          })}
          {!mine.length && <li className="px-4 py-8 text-center text-[13px] text-ink-3">{t('notif.empty')}</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

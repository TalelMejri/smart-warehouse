import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link } from 'react-router'
import { CheckCheck, Settings2, Cpu, BellOff } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Alert, AlertType, Severity } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { SEVERITY_RANK } from '@/rules/alerts'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { UiModal } from '@/components/ui/UiModal'
import { EmptyState } from '@/components/ui/EmptyState'

const TYPES: AlertType[] = ['EXPIRED', 'EXPIRING_SOON', 'LOW_STOCK', 'MISSING_LOCATION', 'PENDING_QC', 'REJECTED', 'FIFO_VIOLATION', 'STOCK_DISCREPANCY']
const SEVERITIES = ['CRITICAL', 'WARNING', 'INFO'] as const

export default function AlertsPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const f = useFormat()

  const [status, setStatus] = useState<'OPEN' | 'RESOLVED' | ''>('OPEN')
  const [type, setType] = useState<AlertType | ''>('')
  const [sev, setSev] = useState<Severity | ''>('')
  const [resolving, setResolving] = useState<Alert | null>(null)
  const [note, setNote] = useState('')
  const [cfg, setCfg] = useState(() => ({
    expiryCriticalDays: String(wh.settings.expiryCriticalDays),
    expiryWarningDays: String(wh.settings.expiryWarningDays),
    pendingQcMaxHours: String(wh.settings.pendingQcMaxHours),
  }))


  const list = wh.alerts
    .filter((a) => (!status || a.status === status) && (!type || a.type === type) && (!sev || a.severity === sev))
    .sort((a, b) => (a.status === b.status ? SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.createdAt.localeCompare(a.createdAt) : a.status === 'OPEN' ? -1 : 1))
  const counts = {
    CRITICAL: wh.openAlerts.filter((a) => a.severity === 'CRITICAL').length,
    WARNING: wh.openAlerts.filter((a) => a.severity === 'WARNING').length,
    INFO: wh.openAlerts.filter((a) => a.severity === 'INFO').length,
  }
  const byType = TYPES.map((tp) => ({ tp, n: wh.openAlerts.filter((a) => a.type === tp).length }))

  function message(a: Alert) {
    const p = wh.product(a.productId)
    return t(`alertMsg.${a.type}`, { ...a.data, lot: a.lotId ?? '', product: p?.name ?? a.productId ?? '', unit: a.data.unit ? t(`unit.${a.data.unit}`) : p ? t(`unit.${p.unit}`) : '' })
  }
  function startResolve(a: Alert) {
    setResolving(a)
    setNote('')
  }
  function resolve() {
    if (!resolving) return
    const r = ops.report(wh.resolveAlert(resolving.id, operatorId, note))
    if (r.ok) setResolving(null)
  }
  function saveCfg(e: FormEvent) {
    e.preventDefault()
    ops.report(
      wh.updateSettings({
        expiryCriticalDays: Number(cfg.expiryCriticalDays),
        expiryWarningDays: Number(cfg.expiryWarningDays),
        pendingQcMaxHours: Number(cfg.pendingQcMaxHours),
      }, operatorId),
    )
  }
  const setCfgField = (k: keyof typeof cfg) => (e: ChangeEvent<HTMLInputElement>) => setCfg({ ...cfg, [k]: e.target.value })

  return (
    <>
      <PageHeader title={t('alerts.title')} subtitle={t('alerts.subtitle')} />

      <div className="mb-4 grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SEVERITIES.map((s) => (
              <button key={s} className={cn('panel flex min-w-32 flex-1 items-center gap-3 px-4 py-3 text-start', sev === s && 'border-forest ring-1 ring-forest')} onClick={() => setSev(sev === s ? '' : s)}>
                <StatusBadge kind="severity" value={s} size="md" />
                <span className="num ms-auto text-[24px] font-semibold">{counts[s]}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as 'OPEN' | 'RESOLVED' | '')} wrapperClassName="w-auto" aria-label={t('field.status')}>
              <NativeSelectOption value="OPEN">{t('status.OPEN')}</NativeSelectOption>
              <NativeSelectOption value="RESOLVED">{t('status.RESOLVED')}</NativeSelectOption>
              <NativeSelectOption value="">{t('common.all')}</NativeSelectOption>
            </NativeSelect>
            <NativeSelect value={type} onChange={(e) => setType(e.target.value as AlertType | '')} wrapperClassName="w-auto" aria-label={t('alerts.type')}>
              <NativeSelectOption value="">{t('alerts.allTypes')}</NativeSelectOption>
              {byType.map((b) => (
                <NativeSelectOption key={b.tp} value={b.tp}>
                  {t(`alertType.${b.tp}`)} ({b.n})
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <span className="num ms-auto self-center text-[13px] text-ink-3">{t('alerts.count', { n: list.length })}</span>
          </div>

          <ul className="space-y-2">
            {list.map((a) => (
              <li key={a.id} className={cn('panel flex flex-wrap items-start gap-3 p-3.5', a.status === 'OPEN' && a.severity === 'CRITICAL' && 'border-s-4 border-s-crit')}>
                <div className="flex w-28 shrink-0 flex-col gap-1">
                  <StatusBadge kind="severity" value={a.severity} />
                  <StatusBadge kind="alert" value={a.status} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="font-semibold">{t(`alertType.${a.type}`)}</span>
                    {a.lotId ? (
                      <Link to={`/lots/${a.lotId}`} className="code link text-[13px]">{a.lotId}</Link>
                    ) : a.productId ? (
                      <Link to={`/products/${a.productId}`} className="code link text-[13px]">{a.productId}</Link>
                    ) : null}
                    <span className="code ms-auto text-[12px] text-ink-3">
                      {a.id} · {f.dateTime(a.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[13.5px] text-ink-2">{message(a)}</p>
                  <p className="mt-1 text-[13px]">
                    <span className="font-medium text-forest">{t('alerts.action')}:</span> {t(`alertAction.${a.type}`)}
                  </p>
                  {a.status === 'RESOLVED' && (
                    <p className="mt-1 text-[12.5px] text-ink-3">
                      {a.resolution === 'AUTO' ? t('alerts.autoResolved') : t('alerts.resolvedBy', { op: a.resolvedBy ?? '' })} · <span className="code">{f.dateTime(a.resolvedAt)}</span>
                      {a.note && <> — {a.note}</>}
                    </p>
                  )}
                </div>
                {a.status === 'OPEN' && (
                  <Button variant="secondary" size="sm" onClick={() => startResolve(a)}>
                    <CheckCheck className="size-4" /> {t('alerts.resolve')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {!list.length && <EmptyState icon={BellOff} title={t('alerts.none')} />}
        </div>

        <aside className="space-y-4 self-start lg:sticky lg:top-20">
          <form className="panel" onSubmit={saveCfg}>
            <div className="panel-head">
              <h3 className="panel-title flex items-center gap-2">
                <Settings2 className="size-4 text-brand" />
                {t('alerts.thresholds')}
              </h3>
            </div>
            <div className="panel-body grid gap-3">
              <div>
                <Label htmlFor="th-c">{t('alerts.criticalDays')}</Label>
                <Input id="th-c" value={cfg.expiryCriticalDays} onChange={setCfgField('expiryCriticalDays')} type="number" min="0" className="num" />
              </div>
              <div>
                <Label htmlFor="th-w">{t('alerts.warningDays')}</Label>
                <Input id="th-w" value={cfg.expiryWarningDays} onChange={setCfgField('expiryWarningDays')} type="number" min="1" className="num" />
              </div>
              <div>
                <Label htmlFor="th-q">{t('alerts.pendingHours')}</Label>
                <Input id="th-q" value={cfg.pendingQcMaxHours} onChange={setCfgField('pendingQcMaxHours')} type="number" min="1" className="num" />
              </div>
              <Button type="submit">{t('alerts.apply')}</Button>
            </div>
          </form>
          <div className="panel p-4 text-[13px] text-ink-2">
            <div className="mb-1.5 flex items-center gap-2 font-medium text-ink">
              <Cpu className="size-4 text-brand" />
              {t('alerts.engineTitle')}
            </div>
            <p>{t('alerts.engineText')}</p>
            <ul className="mt-2 space-y-1">
              {TYPES.map((tp) => (
                <li key={tp} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" />
                  <span>
                    <b className="font-medium text-ink">{t(`alertType.${tp}`)}</b> —{' '}
                    {t(`alertRule.${tp}`, { c: wh.settings.expiryCriticalDays, w: wh.settings.expiryWarningDays, h: wh.settings.pendingQcMaxHours })}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <UiModal
        open={!!resolving}
        title={t('alerts.resolveTitle')}
        size="sm"
        onClose={() => setResolving(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setResolving(null)}>{t('common.cancel')}</Button>
            <Button onClick={resolve}>
              <CheckCheck className="size-4" /> {t('alerts.resolve')}
            </Button>
          </>
        }
      >
        {resolving && (
          <p className="mb-3 text-[13.5px]">
            <b>{t(`alertType.${resolving.type}`)}</b> — {message(resolving)}
          </p>
        )}
        <Label htmlFor="al-note">{t('alerts.note')}</Label>
        <Textarea id="al-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder={t('alerts.notePh')} />
        <p className="hint">{t('alerts.resolveHint', { op: operatorId })}</p>
      </UiModal>
    </>
  )
}

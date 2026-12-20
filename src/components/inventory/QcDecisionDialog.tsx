import { useEffect, useState } from 'react'
import { ShieldCheck, ShieldX } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useOps } from '@/hooks/useOps'
import { useUiStore } from '@/stores/ui'
import { useFormat } from '@/hooks/useFormat'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UiModal } from '@/components/ui/UiModal'
import { StatusBadge } from '@/components/ui/StatusBadge'

type Decision = 'APPROVED' | 'REJECTED'

/** QC decision: requires a QC inspector (role check) — operator and timestamp are recorded. */
export function QcDecisionDialog({
  open,
  lotId,
  preset,
  onClose,
  onDone,
}: {
  open: boolean
  lotId: string | null
  preset?: Decision
  onClose: () => void
  onDone?: (decision: Decision) => void
}) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const ops = useOps()
  const f = useFormat()
  const me = useUiStore((s) => s.operatorId)
  // The signed-in QC inspector decides under their own code (the store and the security rules check it).
  const [decision, setDecision] = useState<Decision>('APPROVED')
  const operator = me
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const lot = wh.lot(lotId)

  useEffect(() => {
    if (open) {
      setDecision(preset ?? 'APPROVED')
      setReason('')
      setErr('')
    }
  }, [open, preset])

  function submit() {
    if (!lotId) return
    const r = ops.report(wh.qcDecision(lotId, decision, operator, reason))
    if (r.ok) onDone?.(decision)
    else setErr(ops.message(r))
  }

  const DecisionIcon = decision === 'APPROVED' ? ShieldCheck : ShieldX

  return (
    <UiModal
      open={open}
      title={t('quality.decisionTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={decision === 'APPROVED' ? 'green' : 'destructive'} onClick={submit}>
            <DecisionIcon className="size-4" /> {decision === 'APPROVED' ? t('quality.confirmApprove') : t('quality.confirmReject')}
          </Button>
        </>
      }
    >
      {lot && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-sm bg-canvas px-3 py-2 text-[13.5px]">
            <span className="code font-semibold">{lot.id}</span>
            <span>{wh.product(lot.productId)?.name}</span>
            <span className="num text-ink-2">{f.qty(lot.quantity, wh.product(lot.productId))}</span>
            <StatusBadge kind="qc" value={lot.qcStatus} className="ms-auto" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-sm border-2 px-3 py-2.5 text-sm font-medium',
                decision === 'APPROVED' ? 'border-green bg-green-50 text-green-700' : 'border-line',
              )}
            >
              <input type="radio" name="qc-decision" value="APPROVED" checked={decision === 'APPROVED'} onChange={() => setDecision('APPROVED')} className="sr-only" />
              <ShieldCheck className="size-5" /> {t('quality.approve')}
            </label>
            <label
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-sm border-2 px-3 py-2.5 text-sm font-medium',
                decision === 'REJECTED' ? 'border-crit bg-crit-50 text-crit' : 'border-line',
              )}
            >
              <input type="radio" name="qc-decision" value="REJECTED" checked={decision === 'REJECTED'} onChange={() => setDecision('REJECTED')} className="sr-only" />
              <ShieldX className="size-5" /> {t('quality.reject')}
            </label>
          </div>
          <p className="text-[13px] text-ink-2">
            {t('quality.inspector')}: <span className="code font-semibold">{me}</span>
          </p>
          <div>
            <Label htmlFor="qc-r">{decision === 'REJECTED' ? t('quality.rejectReason') + ' *' : t('quality.notes')}</Label>
            <Input
              id="qc-r"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={decision === 'REJECTED' ? t('quality.rejectPh') : t('quality.notesPh')}
            />
          </div>
          <p className="text-[12.5px] text-ink-3">{t('quality.recordNote')}</p>
          {err && <p className="error-text" role="alert">{err}</p>}
        </div>
      )}
    </UiModal>
  )
}

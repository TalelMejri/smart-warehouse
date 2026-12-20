/** Turns store OpResults into translated toast notifications. */
import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import type { BlockReason, OpResult } from '@/models/types'
import { useUiStore } from '@/stores/ui'

const WARNING_CODES = ['fifoWarning', 'countDiscrepancy']

export function useOps() {
  const { t } = useI18n()
  const notify = useUiStore((s) => s.notify)

  return useMemo(() => {
    function message(r: OpResult<unknown>) {
      return t(`ops.${r.code}`, r.params ?? {})
    }
    function reasonsText(reasons?: BlockReason[]) {
      return reasons?.map((x) => t(`block.${x}`)).join(' · ')
    }
    function placementText(r: OpResult<unknown>) {
      const issues = String(r.params?.issues ?? '')
      return issues ? issues.split(',').map((i) => t(`placement.${i}`)).join(' · ') : undefined
    }
    function report<T>(r: OpResult<T>, opts: { silentOk?: boolean } = {}): OpResult<T> {
      if (r.ok && !WARNING_CODES.includes(r.code)) {
        if (!opts.silentOk) notify('success', message(r))
      } else if (WARNING_CODES.includes(r.code)) {
        notify('warning', message(r))
      } else {
        notify('error', message(r), reasonsText(r.reasons) ?? placementText(r))
      }
      return r
    }
    return { report, message, reasonsText, placementText }
  }, [t, notify])
}

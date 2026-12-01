import { CircleCheck, OctagonX, TriangleAlert, Info, X } from 'lucide-react'
import { useUiStore } from '@/stores/ui'
import { cn } from '@/lib/utils'

const ICON = { success: CircleCheck, error: OctagonX, warning: TriangleAlert, info: Info }
const TONE = {
  success: 'border-green/40 [&_svg.lead]:text-green',
  error: 'border-crit/50 [&_svg.lead]:text-crit',
  warning: 'border-warn/50 [&_svg.lead]:text-warn',
  info: 'border-info/40 [&_svg.lead]:text-info',
}

export function ToastStack() {
  const toasts = useUiStore((s) => s.toasts)
  const dismiss = useUiStore((s) => s.dismiss)
  return (
    <div className="no-print pointer-events-none fixed inset-x-3 bottom-3 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:end-4 sm:bottom-4 sm:w-96" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = ICON[toast.kind]
        return (
          <div
            key={toast.id}
            className={cn('pointer-events-auto flex w-full animate-slide-in items-start gap-3 rounded-md border bg-surface px-3.5 py-3 shadow-lg', TONE[toast.kind])}
            role={toast.kind === 'error' ? 'alert' : 'status'}
          >
            <Icon className="lead mt-0.5 size-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-ink">{toast.title}</div>
              {toast.detail && <div className="mt-0.5 text-[13px] text-ink-2">{toast.detail}</div>}
            </div>
            <button className="rounded-xs p-0.5 text-ink-3 hover:bg-canvas hover:text-ink" aria-label="×" onClick={() => dismiss(toast.id)}>
              <X className="size-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

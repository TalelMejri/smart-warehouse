import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './dialog'

const WIDTHS = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' }

/** Modal dialog built on shadcn/ui Dialog: title bar, scrollable body, optional footer. */
export function UiModal({
  open,
  title,
  size = 'md',
  onClose,
  footer,
  children,
}: {
  open: boolean
  title: string
  size?: keyof typeof WIDTHS
  onClose: () => void
  footer?: ReactNode
  children?: ReactNode
}) {
  const { t } = useI18n()
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className={WIDTHS[size]}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          // Focus the first field (or action) rather than the close button.
          const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
          if (el) {
            e.preventDefault()
            el.focus()
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">{title}</DialogDescription>
          <DialogClose asChild>
            <Button data-close variant="ghost" className="ms-auto px-1.5 py-1" aria-label={t('common.close')}>
              <X className="size-5" />
            </Button>
          </DialogClose>
        </DialogHeader>
        <div className={cn('overflow-y-auto px-5 py-4')}>{children}</div>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  )
}

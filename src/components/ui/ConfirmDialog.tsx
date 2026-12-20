import { useI18n } from '@/i18n'
import { Button } from './button'
import { UiModal } from './UiModal'

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  return (
    <UiModal
      open={open}
      title={title}
      size="sm"
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>{t('common.cancel')}</Button>
          <Button variant={danger ? 'destructive' : 'default'} onClick={onConfirm}>{confirmLabel ?? t('common.confirm')}</Button>
        </>
      }
    >
      <p className="text-sm text-ink-2">{message}</p>
    </UiModal>
  )
}

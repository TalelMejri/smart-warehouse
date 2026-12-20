import { useEffect, useState } from 'react'
import { Download, RefreshCw, Share, SquarePlus, X } from 'lucide-react'
import { useI18n } from '@/i18n'
import { applyUpdate, canInstall, dismissInstall, promptInstall, usePwa } from '@/services/pwa'
import { Button } from '@/components/ui/button'
import { UiModal } from '@/components/ui/UiModal'

/** Steps for iPhone / iPad, where Safari has no install prompt. */
export function IosInstallDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <UiModal open={open} title={t('pwa.iosTitle')} size="sm" onClose={onClose} footer={<Button onClick={onClose}>{t('common.close')}</Button>}>
      <ol className="space-y-3 text-[14px]">
        <li className="flex items-start gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"><Share className="size-4" /></span>
          {t('pwa.ios1')}
        </li>
        <li className="flex items-start gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"><SquarePlus className="size-4" /></span>
          {t('pwa.ios2')}
        </li>
        <li className="flex items-start gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[13px] font-semibold text-brand-700">3</span>
          {t('pwa.ios3')}
        </li>
      </ol>
    </UiModal>
  )
}

/** Starts the installation: browser prompt where available, otherwise the iOS steps. */
export function useInstall() {
  const [iosOpen, setIosOpen] = useState(false)
  const install = async () => {
    if (!(await promptInstall())) setIosOpen(true)
  }
  const dialog = <IosInstallDialog open={iosOpen} onClose={() => setIosOpen(false)} />
  return { install, dialog }
}

/**
 * Non-intrusive banners: "Install the app" (once, can be dismissed for 14 days) and "Update available".
 * Shown on phones/tablets and desktop browsers that support installation.
 */
export default function InstallPrompt() {
  const { t } = useI18n()
  const pwa = usePwa()
  const { install, dialog } = useInstall()
  const [ready, setReady] = useState(false)
  // Let the user see the page first.
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 8000)
    return () => clearTimeout(id)
  }, [])

  if (pwa.updateReady) {
    return (
      <div className="no-print fixed inset-x-3 bottom-20 z-[70] sm:bottom-3 mx-auto flex max-w-md items-center gap-3 rounded-md border border-line bg-surface p-3 shadow-xl sm:inset-x-auto sm:end-4" role="status">
        <RefreshCw className="size-5 shrink-0 text-brand" />
        <p className="flex-1 text-[13.5px] text-ink">{t('pwa.updateReady')}</p>
        <Button size="sm" onClick={applyUpdate}>{t('pwa.reload')}</Button>
      </div>
    )
  }
  const show = ready && canInstall(pwa) && !pwa.dismissed
  return (
    <>
      {show && (
        <div className="no-print fixed inset-x-3 bottom-20 z-[70] sm:bottom-3 mx-auto flex max-w-md items-start gap-3 rounded-md border border-line bg-surface p-3.5 shadow-xl sm:inset-x-auto sm:start-4" role="dialog" aria-label={t('pwa.title')}>
          <img src="images/android/launchericon-96x96.png" alt="" className="size-11 shrink-0 rounded-md" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-ink">{t('pwa.title')}</p>
            <p className="mt-0.5 text-[12.5px] text-ink-2">{t('pwa.text')}</p>
            <div className="mt-2.5 flex gap-2">
              <Button size="sm" onClick={install}>
                <Download className="size-4" /> {t('pwa.install')}
              </Button>
              <Button size="sm" variant="ghost" onClick={dismissInstall}>{t('pwa.later')}</Button>
            </div>
          </div>
          <button className="rounded-xs p-1 text-ink-3 hover:bg-canvas" aria-label={t('common.close')} onClick={dismissInstall}>
            <X className="size-4" />
          </button>
        </div>
      )}
      {dialog}
    </>
  )
}

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Download, KeyRound, LifeBuoy, LogOut, Monitor, Moon, Sun, UserRound } from 'lucide-react'
import { useI18n, LOCALES } from '@/i18n'
import { useProfile } from '@/hooks/useAuth'
import { changePassword, signOut } from '@/services/session'
import { authErrorMessage, isStrongPassword } from '@/auth/errors'
import { useUiStore } from '@/stores/ui'
import { useTheme, type ThemePref } from '@/stores/theme'
import { canInstall, usePwa } from '@/services/pwa'
import { useInstall } from '@/components/InstallPrompt'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UiModal } from '@/components/ui/UiModal'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function UserMenu() {
  const { t, locale, setLocale } = useI18n()
  const profile = useProfile()
  const navigate = useNavigate()
  const [pwOpen, setPwOpen] = useState(false)
  const theme = useTheme()
  const installable = usePwa(canInstall)
  const { install, dialog } = useInstall()
  if (!profile) return null
  const initials = profile.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm" className="gap-2 ps-1.5" aria-label={t('auth.account')}>
            <span className="flex size-6 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-white">{initials || <UserRound className="size-3.5" />}</span>
            <span className="max-w-[140px] truncate max-md:hidden">{profile.name}</span>
            <span className="code text-[11.5px] text-ink-3 max-lg:hidden">{profile.code}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-semibold text-ink">{profile.name}</div>
            <div className="truncate text-[12px] text-ink-3">{profile.email}</div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[12px]">
              <span className="rounded-xs bg-green-50 px-1.5 py-0.5 font-medium text-green-700">{t(`role.${profile.role}`)}</span>
              <span className="code text-ink-2">{profile.code}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <div className="px-2 py-1.5">
            <div className="mb-1 text-[12px] text-ink-3">{t('theme.label')}</div>
            <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('theme.label')}>
              {(['system', 'light', 'dark'] as ThemePref[]).map((p) => {
                const Icon = p === 'system' ? Monitor : p === 'light' ? Sun : Moon
                return (
                  <button
                    key={p}
                    role="radio"
                    aria-checked={theme.pref === p}
                    onClick={() => theme.setPref(p)}
                    className={`flex flex-col items-center gap-0.5 rounded-sm border px-1 py-1.5 text-[11.5px] ${theme.pref === p ? 'border-brand bg-brand-50 text-ink' : 'border-line text-ink-2 hover:bg-canvas'}`}
                  >
                    <Icon className="size-4" />
                    {t(`theme.${p}`)}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="px-2 py-1.5 sm:hidden">
            <div className="mb-1 text-[12px] text-ink-3">{t('shell.language')}</div>
            <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label={t('shell.language')}>
              {LOCALES.map((l) => (
                <button
                  key={l.code}
                  role="radio"
                  aria-checked={locale === l.code}
                  onClick={() => setLocale(l.code)}
                  className={`rounded-sm border px-1 py-1.5 text-[12px] ${locale === l.code ? 'border-brand bg-brand-50 text-ink' : 'border-line text-ink-2 hover:bg-canvas'}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/help')}>
            <LifeBuoy className="size-4" /> {t('nav.help')}
          </DropdownMenuItem>
          {installable && (
            <DropdownMenuItem onSelect={install}>
              <Download className="size-4" /> {t('pwa.install')}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setPwOpen(true)}>
            <KeyRound className="size-4" /> {t('auth.changePassword')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={async () => {
              await signOut()
              navigate('/login')
            }}
          >
            <LogOut className="size-4" /> {t('auth.signOut')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={pwOpen} onClose={() => setPwOpen(false)} />
      {dialog}
    </>
  )
}

function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const notify = useUiStore((s) => s.notify)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  function close() {
    setCurrent('')
    setNext('')
    setConfirm('')
    setErr('')
    onClose()
  }
  async function submit(e?: FormEvent) {
    e?.preventDefault()
    setErr('')
    if (!isStrongPassword(next)) return setErr(t('auth.errors.weak'))
    if (next !== confirm) return setErr(t('auth.errors.mismatch'))
    setBusy(true)
    try {
      await changePassword(current, next)
      notify('success', t('auth.passwordChanged'))
      close()
    } catch (ex) {
      setErr(authErrorMessage(ex, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <UiModal
      open={open}
      title={t('auth.changePassword')}
      size="sm"
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>{t('common.cancel')}</Button>
          <Button disabled={busy} onClick={() => submit()}>{t('common.save')}</Button>
        </>
      }
    >
      <form className="grid gap-3" onSubmit={submit}>
        <div>
          <Label htmlFor="pw-cur">{t('auth.currentPassword')}</Label>
          <Input id="pw-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="pw-new">{t('auth.newPassword')}</Label>
          <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          <p className="hint">{t('employees.passwordHint')}</p>
        </div>
        <div>
          <Label htmlFor="pw-conf">{t('auth.confirmPassword')}</Label>
          <Input id="pw-conf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {err && <p className="error-text" role="alert">{err}</p>}
        <button type="submit" hidden />
      </form>
    </UiModal>
  )
}

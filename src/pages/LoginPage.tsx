import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ArrowLeft, LockKeyhole, LogOut, UserPlus } from 'lucide-react'
import { useI18n, LOCALES, type AppLocale } from '@/i18n'
import { bootstrapSupervisor, isBootstrapped, signIn, signOut, useSession } from '@/services/session'
import { ROLE_HOME, canOpen } from '@/auth/roles'
import { authErrorMessage, isEmail, isStrongPassword } from '@/auth/errors'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { useTheme } from '@/stores/theme'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import './LandingPage.css'

const fieldDark = 'l-input h-11 focus:border-brand focus:ring-brand/30'

export default function LoginPage() {
  const { t, locale, setLocale } = useI18n()
  const themeMode = useTheme((s) => s.mode)
  const session = useSession()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from
  const [mode, setMode] = useState<'loading' | 'signin' | 'setup'>('loading')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    isBootstrapped().then(
      (done) => setMode(done ? 'signin' : 'setup'),
      () => setMode('signin'),
    )
  }, [])

  if (session.status === 'signedIn' && session.profile) {
    const role = session.profile.role
    const target = from && canOpen(role, from.split('?')[0]) ? from : ROLE_HOME[role]
    return <Navigate to={target} replace />
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    if (!isEmail(email)) return setErr(t('auth.errors.invalidEmail'))
    if (mode === 'setup') {
      if (name.trim().length < 2) return setErr(t('ops.invalidName'))
      if (!isStrongPassword(password)) return setErr(t('auth.errors.weak'))
      if (password !== confirm) return setErr(t('auth.errors.mismatch'))
    }
    setBusy(true)
    try {
      if (mode === 'setup') {
        if (await isBootstrapped()) {
          setMode('signin')
          setErr(t('auth.errors.setupDone'))
          return
        }
        await bootstrapSupervisor(name, email, password)
      } else await signIn(email, password)
    } catch (ex) {
      setErr(authErrorMessage(ex, t))
    } finally {
      setBusy(false)
    }
  }

  const blocked = session.status === 'noProfile' || session.status === 'disabled'

  return (
    <div className="landing relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="hero-grid absolute inset-0" />
        <div className="glow-navy absolute top-[-20%] left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full blur-[130px]" />
        <div className="glow-orange absolute right-[-10%] bottom-[-10%] h-[380px] w-[380px] rounded-full blur-[130px]" />
      </div>

      <header className="mx-auto flex h-16 w-full max-w-[1200px] items-center gap-3 px-4 pt-[env(safe-area-inset-top)] sm:px-6">
        <Link to="/" className="l-muted inline-flex items-center gap-2 text-[13px] hover:underline">
          <ArrowLeft className="size-4 rtl:rotate-180" /> {t('auth.back')}
        </Link>
        <ThemeToggle onDark={themeMode === 'dark'} className={themeMode === 'dark' ? 'ms-auto' : 'ms-auto border-[#c6cdd8] bg-white/70'} />
        <select
          value={locale}
          onChange={(e) => setLocale(e.target.value as AppLocale)}
          className="l-chip h-9 rounded-md border px-2.5 text-[13px] outline-none [&>option]:text-[#141c2b]"
          aria-label={t('shell.language')}
        >
          {LOCALES.map((l) => (
            <option key={l.code} value={l.code}>{l.label}</option>
          ))}
        </select>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="reveal w-full max-w-[420px]">
          <div className="mb-7 flex flex-col items-center text-center">
            <img src="logispark-mark.svg" alt="" className="size-20" />
            <div className="mt-2 font-display text-[22px] font-bold tracking-[0.08em]">LOGISPARK</div>
            <div className="font-display text-[12px] font-semibold tracking-[0.16em] text-[#fc671a]">DERBIGUM AFRICA</div>
            <h1 className="mt-5 text-[26px] font-semibold tracking-tight">{mode === 'setup' ? t('auth.setupTitle') : t('auth.title')}</h1>
            <p className="l-muted mt-1 text-[14px]">{t('auth.subtitle')}</p>
          </div>

          <div className="hero-frame">
            <div className="l-panel rounded-[13px] p-6 shadow-xl">
              {blocked ? (
                <div className="space-y-4 text-center">
                  <p className="l-fg text-[14px]">{session.status === 'disabled' ? t('auth.disabled') : t('auth.noProfile')}</p>
                  <Button className="l-chip w-full border" onClick={() => signOut()}>
                    <LogOut className="size-4" /> {t('auth.signOut')}
                  </Button>
                </div>
              ) : mode === 'loading' || session.status === 'loading' ? (
                <p className="l-muted py-6 text-center text-[14px]">{t('auth.loading')}</p>
              ) : (
                <form className="grid gap-4" noValidate onSubmit={submit}>
                  {mode === 'setup' && (
                    <>
                      <p className="l-chip rounded-md border px-3 py-2.5 text-[13px] leading-relaxed">{t('auth.setupText')}</p>
                      <div>
                        <Label htmlFor="su-name" className="l-muted">{t('auth.name')}</Label>
                        <Input id="su-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={fieldDark} />
                      </div>
                    </>
                  )}
                  <div>
                    <Label htmlFor="li-email" className="l-muted">{t('auth.email')}</Label>
                    <Input id="li-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus className={fieldDark} />
                  </div>
                  <div>
                    <Label htmlFor="li-pw" className="l-muted">{t('auth.password')}</Label>
                    <Input
                      id="li-pw"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                      className={fieldDark}
                    />
                    {mode === 'setup' && <p className="l-faint mt-1 text-[12px]">{t('employees.passwordHint')}</p>}
                  </div>
                  {mode === 'setup' && (
                    <div>
                      <Label htmlFor="su-conf" className="l-muted">{t('auth.confirmPassword')}</Label>
                      <Input id="su-conf" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className={fieldDark} />
                    </div>
                  )}
                  {err && (
                    <p className="rounded-md border border-crit-500/40 bg-crit-500/10 px-3 py-2 text-[13px] text-crit" role="alert">
                      {err}
                    </p>
                  )}
                  <Button type="submit" size="lg" disabled={busy} variant="brand" className="h-11 w-full">
                    {mode === 'setup' ? <UserPlus className="size-4" /> : <LockKeyhole className="size-4" />}
                    {busy ? t('auth.signingIn') : mode === 'setup' ? t('auth.createSupervisor') : t('auth.signIn')}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

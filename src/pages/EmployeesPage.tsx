import { useEffect, useState, type FormEvent } from 'react'
import { Mail, ShieldCheck, UserCheck, UserPlus, UserX } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { UserProfile } from '@/models/types'
import { STAFF_ROLES, ROLE_PREFIX, nextCode, type StaffRole } from '@/auth/roles'
import { authErrorMessage, isEmail, isStrongPassword } from '@/auth/errors'
import { createEmployee, sendPasswordReset, updateEmployee, useEmployees, watchEmployees } from '@/services/employees'
import { useProfile } from '@/hooks/useAuth'
import { useUiStore } from '@/stores/ui'
import { useFormat } from '@/hooks/useFormat'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PageHeader } from '@/components/ui/PageHeader'
import { UiModal } from '@/components/ui/UiModal'
import { EmptyState } from '@/components/ui/EmptyState'

const ROLE_TONE: Record<StaffRole, string> = {
  SUPERVISOR: 'bg-forest text-white',
  STOREKEEPER: 'bg-green-100 text-green-700',
  QC_INSPECTOR: 'bg-warn-100 text-warn',
  PRODUCTION: 'bg-[#efe9f7] text-[#5b3f86] dark:bg-[#2a2140] dark:text-[#c9b6f0]',
  SHIPPING: 'bg-info-50 text-info',
}

export default function EmployeesPage() {
  const { t } = useI18n()
  const me = useProfile()
  const notify = useUiStore((s) => s.notify)
  const f = useFormat()
  const { list, loaded } = useEmployees()
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => watchEmployees(), [])

  async function run(uid: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(uid)
    try {
      await fn()
      notify('success', ok)
    } catch (e) {
      notify('error', authErrorMessage(e, t))
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <PageHeader title={t('employees.title')} subtitle={t('employees.subtitle')}>
        <Button onClick={() => setAdding(true)}>
          <UserPlus className="size-4" /> {t('employees.add')}
        </Button>
      </PageHeader>

      <div className="grid gap-4 2xl:grid-cols-[1fr_340px]">
        <section className="panel overflow-x-auto">
          {list.length ? (
            <table className="table min-w-[820px]">
              <thead>
                <tr>
                  <th>{t('employees.code')}</th>
                  <th>{t('employees.name')}</th>
                  <th>{t('employees.role')}</th>
                  <th>{t('employees.status')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((u) => {
                  const self = u.uid === me?.uid
                  return (
                    <tr key={u.uid} className={cn(!u.active && 'text-ink-3')}>
                      <td className="code font-semibold">{u.code}</td>
                      <td>
                        <div className="font-medium">
                          {u.name} {self && <span className="text-[12px] font-normal text-ink-3">({t('employees.you')})</span>}
                        </div>
                        <div className="text-[12px] text-ink-3">{u.email}</div>
                        <div className="code text-[11px] text-ink-3">{f.date(u.createdAt)}</div>
                      </td>
                      <td>
                        <NativeSelect
                          aria-label={`${t('employees.role')} — ${u.name}`}
                          value={u.role}
                          disabled={self || busy === u.uid}
                          wrapperClassName="w-44"
                          className="py-1.5 text-[13px]"
                          onChange={(e) => run(u.uid, () => updateEmployee(u.uid, { role: e.target.value as StaffRole }), t('employees.updated'))}
                        >
                          {STAFF_ROLES.map((r) => (
                            <NativeSelectOption key={r} value={r}>{t(`role.${r}`)}</NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </td>
                      <td>
                        <Badge className={u.active ? 'bg-green-50 text-green-700' : 'bg-crit-100 text-crit'}>{u.active ? t('employees.active') : t('employees.inactive')}</Badge>
                      </td>
                      <td className="text-end whitespace-nowrap">
                        <Button variant="ghost" size="sm" title={t('employees.resetEmail')} aria-label={t('employees.resetEmail')} disabled={busy === u.uid}
                          onClick={() => run(u.uid, () => sendPasswordReset(u.email), t('employees.resetSent', { email: u.email }))}>
                          <Mail className="size-4" />
                        </Button>
                        {!self && (
                          <Button variant="secondary" size="sm" disabled={busy === u.uid}
                            onClick={() => run(u.uid, () => updateEmployee(u.uid, { active: !u.active }), t('employees.updated'))}>
                            {u.active ? <UserX className="size-3.5" /> : <UserCheck className="size-3.5" />} {u.active ? t('employees.deactivate') : t('employees.reactivate')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <EmptyState title={loaded ? t('employees.empty') : t('data.loading')} />
          )}
          <p className="border-t border-line px-4 py-2.5 text-[12px] text-ink-3">
            {t('employees.roleChangeNote')} {t('employees.selfNote')}
          </p>
        </section>

        <aside className="panel self-start 2xl:max-w-none">
          <div className="panel-head">
            <h3 className="panel-title flex items-center gap-2">
              <ShieldCheck className="size-4 text-brand" />
              {t('employees.rightsTitle')}
            </h3>
          </div>
          <ul className="divide-y divide-line text-[13px]">
            {STAFF_ROLES.map((r) => (
              <li key={r} className="px-4 py-2.5">
                <div className="mb-0.5 flex items-center gap-2">
                  <Badge className={ROLE_TONE[r]}>{t(`role.${r}`)}</Badge>
                  <span className="code text-[11.5px] text-ink-3">{ROLE_PREFIX[r]}-xx</span>
                </div>
                <p className="text-ink-2">{t(`employees.rights.${r}`)}</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-4 py-2.5 text-[12.5px] text-ink-2">{t('employees.everyone')}</p>
        </aside>
      </div>

      <AddEmployeeDialog open={adding} onClose={() => setAdding(false)} existing={list} createdBy={me?.code ?? ''} />
    </>
  )
}

function AddEmployeeDialog({ open, onClose, existing, createdBy }: { open: boolean; onClose: () => void; existing: UserProfile[]; createdBy: string }) {
  const { t } = useI18n()
  const notify = useUiStore((s) => s.notify)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<StaffRole>('STOREKEEPER')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  function close() {
    setName('')
    setEmail('')
    setPassword('')
    setRole('STOREKEEPER')
    setErr('')
    onClose()
  }
  async function submit(e?: FormEvent) {
    e?.preventDefault()
    setErr('')
    if (name.trim().length < 2) return setErr(t('ops.invalidName'))
    if (!isEmail(email)) return setErr(t('auth.errors.invalidEmail'))
    if (!isStrongPassword(password)) return setErr(t('auth.errors.weak'))
    setBusy(true)
    try {
      const p = await createEmployee({ name, email, password, role }, createdBy)
      notify('success', t('employees.created', { name: p.name, code: p.code }))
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
      title={t('employees.add')}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>{t('common.cancel')}</Button>
          <Button disabled={busy} onClick={() => submit()}>
            <UserPlus className="size-4" /> {t('employees.add')}
          </Button>
        </>
      }
    >
      <form className="grid gap-3 sm:grid-cols-2" noValidate onSubmit={submit}>
        <div className="sm:col-span-2">
          <Label htmlFor="em-name">{t('employees.name')}</Label>
          <Input id="em-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="em-email">{t('employees.email')}</Label>
          <Input id="em-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="em-role">{t('employees.role')}</Label>
          <NativeSelect id="em-role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
            {STAFF_ROLES.map((r) => (
              <NativeSelectOption key={r} value={r}>{t(`role.${r}`)}</NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label>{t('employees.code')}</Label>
          <div className="code flex h-[38px] items-center rounded-sm border border-line bg-canvas px-3 text-sm font-semibold">{nextCode(role, existing.map((u) => u.code))}</div>
        </div>
        <p className="hint sm:col-span-2">{t(`employees.rights.${role}`)} {t('employees.codeHint')}</p>
        <div className="sm:col-span-2">
          <Label htmlFor="em-pw">{t('employees.password')}</Label>
          <Input id="em-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <p className="hint">{t('employees.passwordHint')}</p>
        </div>
        {err && (
          <p className="error-text sm:col-span-2" role="alert">
            {err}
          </p>
        )}
        <button type="submit" hidden />
      </form>
    </UiModal>
  )
}

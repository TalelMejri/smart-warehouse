import { Monitor, Moon, Sun } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useTheme, type ThemePref } from '@/stores/theme'
import { cn } from '@/lib/utils'

const ORDER: ThemePref[] = ['system', 'light', 'dark']
const ICON = { system: Monitor, light: Sun, dark: Moon }

/** Cycles system → light → dark. The label always says what is active and what a click does. */
export function ThemeToggle({ className, onDark }: { className?: string; onDark?: boolean }) {
  const { t } = useI18n()
  const { pref, setPref } = useTheme()
  const next = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length]
  const Icon = ICON[pref]
  const label = `${t('theme.label')}: ${t(`theme.${pref}`)} — ${t('theme.switchTo', { mode: t(`theme.${next}`) })}`
  return (
    <button
      type="button"
      onClick={() => setPref(next)}
      title={label}
      aria-label={label}
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-sm border transition-colors',
        onDark ? 'border-white/20 text-white/85 hover:bg-white/10' : 'border-line-strong bg-surface text-ink-2 hover:bg-canvas hover:text-ink',
        className,
      )}
    >
      <Icon className="size-4" />
    </button>
  )
}

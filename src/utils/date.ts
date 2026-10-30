const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD. */
export function toDateISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): string {
  return toDateISO(new Date())
}

export function nowISO(): string {
  return new Date().toISOString()
}

/** Parse YYYY-MM-DD as a UTC day number (timezone-safe day arithmetic). */
function dayNumber(dateISO: string): number {
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from)
}

export function addDays(dateISO: string, days: number): string {
  const n = dayNumber(dateISO) + days
  const d = new Date(n * 86_400_000)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

/** Timestamp `daysAgo` days before now at a given local hour/minute. */
export function stampDaysAgo(daysAgo: number, hour = 9, minute = 0, base = new Date()): string {
  const d = new Date(base)
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

export function addHours(iso: string, hours: number): string {
  return new Date(new Date(iso).getTime() + hours * 3_600_000).toISOString()
}

/** Local calendar date of an ISO timestamp. */
export function dateOf(iso: string): string {
  return iso.length === 10 ? iso : toDateISO(new Date(iso))
}

/** Industrial ISO-style display: 2026-10-30 14:05 (identical in every language). */
export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${toDateISO(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  return dateOf(iso)
}

export function hoursSince(iso: string, now = new Date()): number {
  return (now.getTime() - new Date(iso).getTime()) / 3_600_000
}

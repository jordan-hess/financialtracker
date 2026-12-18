// Dates are local calendar days stored as 'YYYY-MM-DD' strings. They compare
// correctly as strings, and avoid the UTC off-by-one bug v1 had
// (toISOString() gave yesterday's date in South Africa before 02:00).

const pad = (n: number) => String(n).padStart(2, '0')

export function toLocalISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(now: Date = new Date()): string {
  return toLocalISODate(now)
}

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

/** Parses a 'YYYY-MM-DD' string as a local date (not UTC midnight). */
export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function formatDate(iso: string, locale = 'en-ZA'): string {
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(
    parseISODate(iso),
  )
}

// ---- Periods -------------------------------------------------------------

export type Period = { kind: 'all' } | { kind: 'month'; month: string } // month = 'YYYY-MM'

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

/** The month containing `date`, taking monthStartDay into account. */
export function monthOf(date: string, monthStartDay = 1): string {
  const [y, m, d] = date.split('-').map(Number)
  const start = Math.min(monthStartDay, daysInMonth(y, m - 1))
  if (d >= start) return `${y}-${pad(m)}`
  return shiftMonth(`${y}-${pad(m)}`, -1)
}

export function currentMonth(monthStartDay = 1, now: Date = new Date()): string {
  return monthOf(todayISO(now), monthStartDay)
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + delta
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`
}

/** Start date (inclusive) and end date (exclusive) of a budget month. */
export function monthRange(month: string, monthStartDay = 1): { start: string; end: string } {
  const startOf = (mm: string) => {
    const [y, m] = mm.split('-').map(Number)
    const day = Math.min(monthStartDay, daysInMonth(y, m - 1))
    return `${y}-${pad(m)}-${pad(day)}`
  }
  return { start: startOf(month), end: startOf(shiftMonth(month, 1)) }
}

export function formatMonthLabel(month: string, locale = 'en-ZA'): string {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(new Date(y, m - 1, 1))
}

export function daysBetween(fromIso: string, to: Date): number {
  return Math.floor((to.getTime() - new Date(fromIso).getTime()) / 86_400_000)
}

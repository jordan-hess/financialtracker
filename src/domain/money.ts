// Money is stored as integer cents. Floats are never used for stored amounts.

const formatters = new Map<string, Intl.NumberFormat>()

export function formatCents(cents: number, locale = 'en-ZA', currency = 'ZAR'): string {
  const key = `${locale}|${currency}`
  let fmt = formatters.get(key)
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, { style: 'currency', currency })
    formatters.set(key, fmt)
  }
  return fmt.format(cents / 100)
}

/**
 * Parses what a person types into cents, without float arithmetic.
 * Accepts "12", "12.5", "12,50", "R 1 234,56", "1,234.56" and "1.234,56".
 * Returns null if the text isn't a valid amount (more than 2 decimals, letters, etc.).
 */
export function parseAmountToCents(input: string): number | null {
  const s = input.replace(/[\s\u00a0\u202f]/g, '').replace(/^R/i, '')
  if (s === '' || s.startsWith('-')) return null

  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  let decimalSep: ',' | '.' | null = null
  if (lastComma >= 0 && lastDot >= 0) {
    decimalSep = lastComma > lastDot ? ',' : '.'
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? ',' : '.'
    const after = s.length - s.lastIndexOf(sep) - 1
    const count = s.split(sep).length - 1
    // A single "." is always a decimal point ("12.345" is rejected as 3 decimals).
    // A single "," followed by 1–2 digits is a decimal comma. Otherwise
    // ("1,234" or "1.234.567") it's a thousands separator.
    decimalSep = count === 1 && (sep === '.' || after <= 2) ? sep : null
  }

  let whole = s
  let frac = ''
  if (decimalSep) {
    const idx = s.lastIndexOf(decimalSep)
    whole = s.slice(0, idx)
    frac = s.slice(idx + 1)
  }
  const thousandsSep = decimalSep === ',' ? '.' : ','
  whole = whole.split(thousandsSep).join('')
  if (decimalSep === null) whole = whole.replace(/[.,]/g, '')

  if (!/^\d*$/.test(whole) || !/^\d{0,2}$/.test(frac)) return null
  if (whole === '' && frac === '') return null

  const cents = Number(whole || '0') * 100 + Number(frac.padEnd(2, '0') || '0')
  return Number.isSafeInteger(cents) ? cents : null
}

/** Converts v1 float rands to cents (used only by the migration). */
export function randsToCents(rands: number): number {
  return Math.round(rands * 100)
}

/** Cents to a plain "1234.50" string, for inputs and CSV. */
export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

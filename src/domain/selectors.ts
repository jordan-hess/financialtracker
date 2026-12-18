import { monthRange, type Period } from './dates'
import type { Category, Transaction, TransactionType } from './types'

export function filterByPeriod(txs: Transaction[], period: Period, monthStartDay = 1): Transaction[] {
  if (period.kind === 'all') return txs
  const { start, end } = monthRange(period.month, monthStartDay)
  return txs.filter((t) => t.date >= start && t.date < end)
}

export type Totals = { incomeCents: number; expenseCents: number; balanceCents: number }

/** Transfers move money between accounts, so they don't count as income or expense. */
export function computeTotals(txs: Transaction[]): Totals {
  let incomeCents = 0
  let expenseCents = 0
  for (const t of txs) {
    if (t.type === 'income') incomeCents += t.amountCents
    else if (t.type === 'expense') expenseCents += t.amountCents
  }
  return { incomeCents, expenseCents, balanceCents: incomeCents - expenseCents }
}

export type CategoryTotal = { categoryId: string; cents: number }

/** Expense totals per category, largest first. */
export function expenseByCategory(txs: Transaction[]): CategoryTotal[] {
  const map = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== 'expense') continue
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amountCents)
  }
  return [...map.entries()]
    .map(([categoryId, cents]) => ({ categoryId, cents }))
    .sort((a, b) => b.cents - a.cents)
}

// ---- Search, filter, sort ---------------------------------------------------

export type SortKey = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'

export type ListQuery = {
  search: string
  type: TransactionType | 'all'
  categoryId: string | 'all'
  from: string // 'YYYY-MM-DD' or ''
  to: string // inclusive, 'YYYY-MM-DD' or ''
  sort: SortKey
}

export const EMPTY_QUERY: ListQuery = {
  search: '',
  type: 'all',
  categoryId: 'all',
  from: '',
  to: '',
  sort: 'date-desc',
}

export function isQueryActive(q: ListQuery): boolean {
  return q.search.trim() !== '' || q.type !== 'all' || q.categoryId !== 'all' || q.from !== '' || q.to !== ''
}

export function applyQuery(txs: Transaction[], q: ListQuery, categories: Category[] = []): Transaction[] {
  const needle = q.search.trim().toLocaleLowerCase()
  const catNames = new Map(categories.map((c) => [c.id, c.name.toLocaleLowerCase()]))
  const result = txs.filter((t) => {
    if (q.type !== 'all' && t.type !== q.type) return false
    if (q.categoryId !== 'all' && t.categoryId !== q.categoryId) return false
    if (q.from && t.date < q.from) return false
    if (q.to && t.date > q.to) return false
    if (needle) {
      const inNote = (t.note ?? '').toLocaleLowerCase().includes(needle)
      const inCategory = (catNames.get(t.categoryId) ?? '').includes(needle)
      if (!inNote && !inCategory) return false
    }
    return true
  })
  return sortTransactions(result, q.sort)
}

export function sortTransactions(txs: Transaction[], sort: SortKey): Transaction[] {
  const byCreated = (a: Transaction, b: Transaction) => b.createdAt.localeCompare(a.createdAt)
  const cmp: Record<SortKey, (a: Transaction, b: Transaction) => number> = {
    'date-desc': (a, b) => b.date.localeCompare(a.date) || byCreated(a, b),
    'date-asc': (a, b) => a.date.localeCompare(b.date) || -byCreated(a, b),
    'amount-desc': (a, b) => b.amountCents - a.amountCents || b.date.localeCompare(a.date),
    'amount-asc': (a, b) => a.amountCents - b.amountCents || b.date.localeCompare(a.date),
  }
  return [...txs].sort(cmp[sort]) // stable sort, so ties keep their stored order
}

/** Unique notes, most recently used first. Used for the description suggestions. */
export function recentNotes(txs: Transaction[], limit = 20): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const t of sortTransactions(txs, 'date-desc')) {
    const note = t.note?.trim()
    if (!note) continue
    const key = note.toLocaleLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(note)
    if (out.length >= limit) break
  }
  return out
}

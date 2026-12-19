import { describe, expect, it } from 'vitest'
import { currentMonth, monthOf, monthRange, shiftMonth } from './dates'
import {
  applyQuery,
  computeTotals,
  EMPTY_QUERY,
  expenseByCategory,
  filterByPeriod,
  recentNotes,
} from './selectors'
import { DEFAULT_CATEGORIES } from './categories'
import type { Transaction } from './types'

let seq = 0
const tx = (over: Partial<Transaction>): Transaction => ({
  id: `t${++seq}`,
  type: 'expense',
  amountCents: 1000,
  categoryId: 'cat_food',
  accountId: 'default',
  date: '2026-12-10',
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  ...over,
})

const txs = [
  tx({ id: 'nov-salary', type: 'income', categoryId: 'cat_salary', amountCents: 2_000_000, date: '2026-11-25' }),
  tx({ id: 'nov-food', amountCents: 5000, date: '2026-11-30', note: 'Groceries' }),
  tx({ id: 'dec-rent', categoryId: 'cat_rent', amountCents: 800_000, date: '2026-12-01', note: 'Rent Dec' }),
  tx({ id: 'dec-food', amountCents: 12_550, date: '2026-12-15', note: 'groceries' }),
  tx({ id: 'dec-transfer', type: 'transfer', amountCents: 99_999, date: '2026-12-16' }),
  tx({ id: 'jan-food', amountCents: 100, date: '2027-01-01', note: 'Coffee' }),
]

describe('periods', () => {
  it('computes month ranges, including custom start days', () => {
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2027-01-01' })
    expect(monthRange('2026-12', 25)).toEqual({ start: '2026-12-25', end: '2027-01-25' })
    // The start day is clamped in short months.
    expect(monthRange('2027-02', 31)).toEqual({ start: '2027-02-28', end: '2027-03-31' })
  })

  it('works out which month a date falls in', () => {
    expect(monthOf('2026-12-24', 25)).toBe('2026-11')
    expect(monthOf('2026-12-25', 25)).toBe('2026-12')
    expect(currentMonth(1, new Date(2026, 11, 18))).toBe('2026-12')
  })

  it('shifts months across year boundaries', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-06', -18)).toBe('2024-12')
  })

  it('filters by month or all time', () => {
    expect(filterByPeriod(txs, { kind: 'month', month: '2026-12' }).map((t) => t.id)).toEqual([
      'dec-rent',
      'dec-food',
      'dec-transfer',
    ])
    expect(filterByPeriod(txs, { kind: 'all' })).toHaveLength(txs.length)
    // Salary-day months: 25 Nov – 24 Dec
    expect(filterByPeriod(txs, { kind: 'month', month: '2026-11' }, 25).map((t) => t.id)).toEqual([
      'nov-salary',
      'nov-food',
      'dec-rent',
      'dec-food',
      'dec-transfer',
    ])
  })
})

describe('totals', () => {
  it('sums income and expenses and leaves out transfers', () => {
    expect(computeTotals(txs)).toEqual({
      incomeCents: 2_000_000,
      expenseCents: 5000 + 800_000 + 12_550 + 100,
      balanceCents: 2_000_000 - 817_650,
    })
    expect(computeTotals([])).toEqual({ incomeCents: 0, expenseCents: 0, balanceCents: 0 })
  })

  it('groups expenses by category, largest first', () => {
    expect(expenseByCategory(txs)).toEqual([
      { categoryId: 'cat_rent', cents: 800_000 },
      { categoryId: 'cat_food', cents: 17_650 },
    ])
  })
})

describe('applyQuery', () => {
  const ids = (q: Partial<typeof EMPTY_QUERY>) =>
    applyQuery(txs, { ...EMPTY_QUERY, ...q }, DEFAULT_CATEGORIES).map((t) => t.id)

  it('sorts newest first by default', () => {
    expect(ids({})[0]).toBe('jan-food')
    expect(ids({}).at(-1)).toBe('nov-salary')
  })

  it('searches notes and category names, ignoring case', () => {
    expect(ids({ search: 'GROCER' })).toEqual(['dec-food', 'nov-food'])
    expect(ids({ search: 'rent' })).toEqual(['dec-rent'])
    expect(ids({ search: 'salary' })).toEqual(['nov-salary'])
  })

  it('filters by type, category and an inclusive date range', () => {
    expect(ids({ type: 'income' })).toEqual(['nov-salary'])
    expect(ids({ categoryId: 'cat_food', from: '2026-11-30', to: '2026-12-15' })).toEqual(['dec-food', 'nov-food'])
  })

  it('sorts by amount', () => {
    expect(ids({ sort: 'amount-desc' })[0]).toBe('nov-salary')
    expect(ids({ sort: 'amount-asc' })[0]).toBe('jan-food')
  })
})

describe('recentNotes', () => {
  it('returns unique notes, newest first', () => {
    expect(recentNotes(txs)).toEqual(['Coffee', 'groceries', 'Rent Dec'])
  })
})

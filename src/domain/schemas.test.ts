import { describe, expect, it } from 'vitest'
import { todayISO } from './dates'
import { validateTransactionForm, type TransactionFormValues } from './schemas'

const base: TransactionFormValues = {
  type: 'expense',
  categoryId: 'cat_food',
  amount: '120,50',
  note: '  Lunch  ',
  date: '2026-12-18',
}

describe('validateTransactionForm', () => {
  it('parses valid input to cents and trims the note', () => {
    const res = validateTransactionForm(base)
    expect(res).toEqual({
      ok: true,
      value: { type: 'expense', categoryId: 'cat_food', amount: 12050, note: 'Lunch', date: '2026-12-18' },
    })
  })

  it('defaults a missing date to today and an empty note to undefined', () => {
    const res = validateTransactionForm({ ...base, date: '', note: ' ' })
    expect(res.ok && res.value.date).toBe(todayISO())
    expect(res.ok && res.value.note).toBeUndefined()
  })

  it('reports an error for each invalid field', () => {
    const res = validateTransactionForm({ ...base, amount: '0', categoryId: '', date: '2026-02-31' })
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.amount).toMatch(/more than/)
      expect(res.errors.categoryId).toMatch(/category/)
      expect(res.errors.date).toMatch(/date/)
    }
  })

  it('rejects amounts that are not numbers', () => {
    const res = validateTransactionForm({ ...base, amount: 'abc' })
    expect(!res.ok && res.errors.amount).toMatch(/number/)
  })
})

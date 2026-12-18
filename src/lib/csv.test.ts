import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '@/domain/categories'
import { csvCell, transactionsToCsv } from './csv'

describe('csv', () => {
  it('escapes quotes, commas and newlines', () => {
    expect(csvCell('plain')).toBe('plain')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
  })

  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=SUM(A1)')).toBe(`"'=SUM(A1)"`)
    expect(csvCell('-5')).toBe(`"'-5"`)
  })

  it('writes a header and one row per transaction', () => {
    const csv = transactionsToCsv(
      [
        {
          id: '1',
          type: 'expense',
          amountCents: 12050,
          categoryId: 'cat_food',
          accountId: 'default',
          date: '2026-12-18',
          note: 'Lunch, with team',
          createdAt: '2026-12-18T00:00:00.000Z',
          updatedAt: '2026-12-18T00:00:00.000Z',
        },
      ],
      DEFAULT_CATEGORIES,
    )
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Date,Type,Category,Amount,Description',
      '2026-12-18,expense,Food,120.50,"Lunch, with team"',
      '',
    ])
  })
})

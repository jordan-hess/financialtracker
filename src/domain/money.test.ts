import { describe, expect, it } from 'vitest'
import { centsToDecimalString, formatCents, parseAmountToCents, randsToCents } from './money'

describe('parseAmountToCents', () => {
  it.each([
    ['12', 1200],
    ['12.5', 1250],
    ['12,50', 1250],
    ['0,01', 1],
    ['R 1 234,56', 123456],
    ['1,234.56', 123456],
    ['1.234,56', 123456],
    ['1,234', 123400],
    ['1 000 000', 100000000],
    [',5', 50],
  ])('parses %s', (input, expected) => expect(parseAmountToCents(input)).toBe(expected))

  it.each(['', 'abc', '12.345', '-5', '1.2.3,4.5', 'R'])('rejects %j', (input) =>
    expect(parseAmountToCents(input)).toBeNull(),
  )
})

describe('formatting', () => {
  it('formats cents as ZAR the en-ZA way', () => {
    // en-ZA uses non-breaking spaces. Normalise them so the test is readable.
    const norm = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')
    expect(norm(formatCents(0))).toBe('R 0,00')
    expect(norm(formatCents(123456))).toBe('R 1 234,56')
  })

  it('converts between cents and decimal strings', () => {
    expect(centsToDecimalString(123456)).toBe('1234.56')
    expect(centsToDecimalString(5)).toBe('0.05')
    expect(centsToDecimalString(-150)).toBe('-1.50')
    expect(randsToCents(0.1 + 0.2)).toBe(30)
  })
})

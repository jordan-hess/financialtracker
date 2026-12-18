import { describe, expect, it } from 'vitest'
import { AppDataSchema } from '@/domain/schemas'
import { createEmptyAppData, detectVersion, migrateToLatest, migrateV1toV2, MigrationError } from './migrations'

const NOW = new Date('2026-12-18T10:00:00Z')

// The exact shape v1's useTransactions wrote (newest added first).
const v1Fixture = [
  { id: 'a1', type: 'expense', category: 'Food', amount: 85.5, description: 'Lunch', date: '2026-12-17' },
  { id: 'a2', type: 'income', category: 'Salary', amount: 25000, description: '', date: '2026-12-01' },
  { id: 'a3', type: 'expense', category: 'Rent', amount: 8500, description: 'December rent', date: '2026-12-01' },
  { id: 'a4', type: 'income', category: 'Other Income', amount: 0.1 + 0.2, description: 'Float test', date: '2026-11-30' },
  { id: 'a5', type: 'expense', category: 'Other', amount: 19.99, date: '2026-11-15' },
]

describe('detectVersion', () => {
  it('treats a bare array as v1', () => expect(detectVersion([])).toBe(1))
  it('reads the version field', () => expect(detectVersion({ version: 2 })).toBe(2))
  it('returns null for anything else', () => {
    expect(detectVersion(null)).toBeNull()
    expect(detectVersion({ foo: 1 })).toBeNull()
    expect(detectVersion('x')).toBeNull()
  })
})

describe('migrateV1toV2', () => {
  it('converts every v1 transaction to a schema-valid v2 record', () => {
    const { data, issues } = migrateV1toV2(v1Fixture, NOW)
    expect(issues).toEqual([])
    expect(AppDataSchema.safeParse(data).success).toBe(true)
    expect(data.version).toBe(2)
    expect(data.transactions).toHaveLength(v1Fixture.length)
  })

  it('keeps ids, types, dates and order, and renames description to note', () => {
    const { data } = migrateV1toV2(v1Fixture, NOW)
    expect(data.transactions.map((t) => t.id)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5'])
    expect(data.transactions.map((t) => t.type)).toEqual(['expense', 'income', 'expense', 'income', 'expense'])
    expect(data.transactions.map((t) => t.date)).toEqual(v1Fixture.map((r) => r.date))
    expect(data.transactions[0].note).toBe('Lunch')
    expect(data.transactions[1]).not.toHaveProperty('note') // empty description is dropped
    expect(data.transactions[0].accountId).toBe('default')
  })

  it('converts float rands to integer cents, including float error', () => {
    const { data } = migrateV1toV2(v1Fixture, NOW)
    expect(data.transactions.map((t) => t.amountCents)).toEqual([8550, 2500000, 850000, 30, 1999])
    data.transactions.forEach((t) => expect(Number.isInteger(t.amountCents)).toBe(true))
  })

  it('maps category names to the seeded category ids', () => {
    const { data } = migrateV1toV2(v1Fixture, NOW)
    expect(data.transactions.map((t) => t.categoryId)).toEqual([
      'cat_food',
      'cat_salary',
      'cat_rent',
      'cat_other_income',
      'cat_other',
    ])
  })

  it('preserves the totals v1 would have shown', () => {
    const { data } = migrateV1toV2(v1Fixture, NOW)
    const sum = (type: string) =>
      data.transactions.filter((t) => t.type === type).reduce((s, t) => s + t.amountCents, 0)
    const v1Sum = (type: string) =>
      v1Fixture.filter((t) => t.type === type).reduce((s, t) => s + Math.round(t.amount * 100), 0)
    expect(sum('income')).toBe(v1Sum('income'))
    expect(sum('expense')).toBe(v1Sum('expense'))
  })

  it('keeps unknown category names as custom categories', () => {
    const { data, issues } = migrateV1toV2(
      [{ id: 'x', type: 'expense', category: 'Pets', amount: 100, description: '', date: '2026-12-01' }],
      NOW,
    )
    const cat = data.categories.find((c) => c.name === 'Pets')
    expect(cat).toMatchObject({ type: 'expense', archived: false })
    expect(data.transactions[0].categoryId).toBe(cat!.id)
    expect(issues).toHaveLength(1)
  })

  it('never drops information from malformed rows', () => {
    const { data, issues } = migrateV1toV2(
      [
        { id: 'b1', type: 'expense', category: 'Food', amount: 'abc', description: 'Broken amount', date: '2026-12-01' },
        { id: 'b2', type: 'expense', category: 'Food', amount: 10, description: 'Broken date', date: 'not a date' },
        { id: 'b1', type: 'expense', category: 'Food', amount: -5, description: 'Duplicate id', date: '2026-12-02' },
        { id: 'b4', category: 'Salary', amount: 10, date: '2026-12-02' },
      ],
      NOW,
    )
    expect(data.transactions).toHaveLength(4)
    expect(data.transactions[0].note).toContain('Broken amount')
    expect(data.transactions[0].note).toContain('[v1 amount: "abc"]')
    expect(data.transactions[1].note).toContain('[v1 date: "not a date"]')
    expect(data.transactions[1].date).toBe('2026-12-18')
    expect(data.transactions[2].id).not.toBe('b1')
    expect(data.transactions[2].amountCents).toBe(500)
    expect(data.transactions[3].type).toBe('income') // inferred from category
    expect(issues.length).toBeGreaterThanOrEqual(5)
    expect(AppDataSchema.safeParse(data).success).toBe(true)
  })

  it('handles an empty v1 array', () => {
    const { data, issues } = migrateV1toV2([], NOW)
    expect(data).toEqual({ ...createEmptyAppData() })
    expect(issues).toEqual([])
  })
})

describe('migrateToLatest', () => {
  it('migrates v1 and reports it', () => {
    const { data, report } = migrateToLatest(v1Fixture)
    expect(report).toMatchObject({ from: 1, to: 2, transactionCount: 5, issues: [] })
    expect(data.transactions).toHaveLength(5)
  })

  it('passes valid v2 data through unchanged (running it twice is safe)', () => {
    const once = migrateToLatest(v1Fixture).data
    const twice = migrateToLatest(JSON.parse(JSON.stringify(once)))
    expect(twice.report).toBeUndefined()
    expect(twice.data).toEqual(once)
  })

  it('rejects data from a newer version', () => {
    expect(() => migrateToLatest({ ...createEmptyAppData(), version: 3 })).toThrow(/newer version/)
  })

  it('rejects unrecognised shapes', () => {
    expect(() => migrateToLatest({ hello: 'world' })).toThrow(MigrationError)
  })

  it('rejects v2 data that fails validation, with details', () => {
    const bad = createEmptyAppData() as unknown as Record<string, unknown>
    bad.transactions = [{ id: 'x', type: 'expense', amountCents: 1.5 }]
    try {
      migrateToLatest(bad)
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(MigrationError)
      expect((e as MigrationError).details.length).toBeGreaterThan(0)
    }
  })
})

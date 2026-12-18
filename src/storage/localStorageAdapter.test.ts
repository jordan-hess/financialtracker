// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import type { Transaction } from '@/domain/types'
import {
  CORRUPT_KEY_PREFIX,
  LocalStorageAdapter,
  PRE_RESTORE_KEY,
  STORAGE_KEY,
  V1_STORAGE_KEY,
} from './localStorageAdapter'
import { MigrationError } from './migrations'

const v1Json = JSON.stringify([
  { id: 'a1', type: 'expense', category: 'Food', amount: 85.5, description: 'Lunch', date: '2026-12-17' },
  { id: 'a2', type: 'income', category: 'Salary', amount: 25000, description: '', date: '2026-12-01' },
])

const tx = (over: Partial<Transaction> = {}): Transaction => ({
  id: 't1',
  type: 'expense',
  amountCents: 1000,
  categoryId: 'cat_food',
  accountId: 'default',
  date: '2026-12-10',
  createdAt: '2026-12-10T08:00:00.000Z',
  updatedAt: '2026-12-10T08:00:00.000Z',
  ...over,
})

beforeEach(() => localStorage.clear())

describe('LocalStorageAdapter.getAll', () => {
  it('starts empty with seeded categories when nothing is stored', async () => {
    const { data, migration, warning } = await new LocalStorageAdapter().getAll()
    expect(data.transactions).toEqual([])
    expect(data.categories.length).toBe(11)
    expect(migration).toBeUndefined()
    expect(warning).toBeUndefined()
  })

  it('migrates v1 data, writes v2, and leaves the v1 key untouched', async () => {
    localStorage.setItem(V1_STORAGE_KEY, v1Json)
    const { data, migration } = await new LocalStorageAdapter().getAll()
    expect(migration?.from).toBe(1)
    expect(data.transactions.map((t) => t.amountCents)).toEqual([8550, 2500000])
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).version).toBe(2)
    expect(localStorage.getItem(V1_STORAGE_KEY)).toBe(v1Json)
  })

  it('migrates only once: the second load reads v2', async () => {
    localStorage.setItem(V1_STORAGE_KEY, v1Json)
    const a = new LocalStorageAdapter()
    await a.getAll()
    await a.remove('a1')
    const second = await new LocalStorageAdapter().getAll()
    expect(second.migration).toBeUndefined()
    expect(second.data.transactions.map((t) => t.id)).toEqual(['a2'])
  })

  it('keeps a copy of corrupt v2 data instead of overwriting it', async () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    const { data, warning } = await new LocalStorageAdapter().getAll()
    expect(warning).toMatch(/couldn't be read/)
    expect(data.transactions).toEqual([])
    const corruptKey = Object.keys(localStorage).find((k) => k.startsWith(CORRUPT_KEY_PREFIX))
    expect(localStorage.getItem(corruptKey!)).toBe('{not json')
  })

  it('leaves unreadable v1 data in place', async () => {
    localStorage.setItem(V1_STORAGE_KEY, 'garbage')
    const { warning } = await new LocalStorageAdapter().getAll()
    expect(warning).toMatch(/still stored/)
    expect(localStorage.getItem(V1_STORAGE_KEY)).toBe('garbage')
  })
})

describe('LocalStorageAdapter mutations', () => {
  it('saves (insert and update by id) and removes', async () => {
    const a = new LocalStorageAdapter()
    await a.getAll()
    await a.save(tx())
    await a.save(tx({ id: 't2' }))
    let data = await a.save(tx({ amountCents: 2500 }))
    expect(data.transactions.map((t) => [t.id, t.amountCents])).toEqual([
      ['t2', 1000],
      ['t1', 2500],
    ])
    data = await a.remove('t2')
    expect(data.transactions.map((t) => t.id)).toEqual(['t1'])
    expect((await new LocalStorageAdapter().getAll()).data.transactions).toHaveLength(1)
  })

  it('updates settings', async () => {
    const a = new LocalStorageAdapter()
    await a.getAll()
    const data = await a.updateSettings({ lastBackupAt: '2026-12-18T10:00:00.000Z' })
    expect(data.settings.lastBackupAt).toBe('2026-12-18T10:00:00.000Z')
    expect(data.settings.currency).toBe('ZAR')
  })
})

describe('export and import', () => {
  it('round-trips a backup', async () => {
    const a = new LocalStorageAdapter()
    await a.getAll()
    await a.save(tx())
    const backup = await a.exportData()
    localStorage.clear()

    const b = new LocalStorageAdapter()
    await b.getAll()
    const { data } = await b.importData(backup)
    expect(data.transactions).toEqual([tx()])
  })

  it('keeps the previous data before a restore', async () => {
    const a = new LocalStorageAdapter()
    await a.getAll()
    await a.save(tx())
    const before = localStorage.getItem(STORAGE_KEY)
    await a.importData(JSON.stringify({ ...JSON.parse(before!), transactions: [] }))
    expect(localStorage.getItem(PRE_RESTORE_KEY)).toBe(before)
  })

  it('rejects invalid files and changes nothing', async () => {
    const a = new LocalStorageAdapter()
    await a.getAll()
    await a.save(tx())
    const before = localStorage.getItem(STORAGE_KEY)
    await expect(a.importData('nope')).rejects.toBeInstanceOf(MigrationError)
    await expect(a.importData('{"version":2}')).rejects.toBeInstanceOf(MigrationError)
    await expect(
      a.importData(JSON.stringify({ ...JSON.parse(before!), transactions: [tx({ categoryId: 'missing' })] })),
    ).rejects.toThrow(/validation/)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before)
  })

  it('accepts a raw v1 array as a restore file', async () => {
    const a = new LocalStorageAdapter()
    await a.getAll()
    const { data, migration } = await a.importData(v1Json)
    expect(migration?.from).toBe(1)
    expect(data.transactions).toHaveLength(2)
  })
})

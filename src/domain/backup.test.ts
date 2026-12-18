import { describe, expect, it } from 'vitest'
import { createEmptyAppData } from '@/storage/migrations'
import { needsBackupReminder } from './backup'
import type { AppData, Transaction } from './types'

const NOW = new Date('2026-12-18T12:00:00Z')
const tx = (createdAt: string): Transaction => ({
  id: createdAt,
  type: 'expense',
  amountCents: 100,
  categoryId: 'cat_food',
  accountId: 'default',
  date: createdAt.slice(0, 10),
  createdAt,
  updatedAt: createdAt,
})
const withData = (txs: Transaction[], lastBackupAt?: string): AppData => {
  const d = createEmptyAppData()
  return { ...d, transactions: txs, settings: { ...d.settings, lastBackupAt } }
}

describe('needsBackupReminder', () => {
  it('stays quiet when there is no data', () => {
    expect(needsBackupReminder(withData([]), NOW)).toBe(false)
  })
  it('does not nag new users who have never backed up', () => {
    expect(needsBackupReminder(withData([tx('2026-12-01T00:00:00Z')]), NOW)).toBe(false)
  })
  it('reminds after 30 days with no backup ever', () => {
    expect(needsBackupReminder(withData([tx('2026-11-18T12:00:00Z')]), NOW)).toBe(true)
  })
  it('reminds when the last backup is 30 or more days old', () => {
    const txs = [tx('2026-01-01T00:00:00Z')]
    expect(needsBackupReminder(withData(txs, '2026-11-19T12:00:00Z'), NOW)).toBe(false)
    expect(needsBackupReminder(withData(txs, '2026-11-18T12:00:00Z'), NOW)).toBe(true)
  })
})

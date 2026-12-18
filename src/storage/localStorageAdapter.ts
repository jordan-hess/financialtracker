import type { AppData, Settings, Transaction } from '@/domain/types'
import { createEmptyAppData, migrateToLatest, MigrationError } from './migrations'
import type { ImportResult, LoadResult, StorageAdapter } from './StorageAdapter'

export const STORAGE_KEY = 'ft_data'
/** v1's key. It is read for migration and never written or deleted. */
export const V1_STORAGE_KEY = 'ft_transactions'
/** A copy of the data as it was just before the last restore. */
export const PRE_RESTORE_KEY = 'ft_data_pre_restore'
export const CORRUPT_KEY_PREFIX = 'ft_data_corrupt_'

export function parseJSON(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new MigrationError('The file is not valid JSON.')
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  private cache: AppData | null = null

  constructor(private readonly storage: Storage = window.localStorage) {}

  async getAll(): Promise<LoadResult> {
    let warning: string | undefined

    const current = this.storage.getItem(STORAGE_KEY)
    if (current !== null) {
      try {
        const { data, report } = migrateToLatest(parseJSON(current))
        if (report) this.write(data) // stored as an older v2+ format: upgrade in place
        return { data: (this.cache = data), migration: report }
      } catch (e) {
        // Keep the unreadable copy, then fall back to v1 or empty data.
        const key = `${CORRUPT_KEY_PREFIX}${Date.now()}`
        this.storage.setItem(key, current)
        warning = `Saved data couldn't be read (${(e as Error).message}). A copy was kept in your browser under "${key}".`
      }
    }

    const v1 = this.storage.getItem(V1_STORAGE_KEY)
    if (v1 !== null) {
      try {
        const { data, report } = migrateToLatest(parseJSON(v1))
        this.write(data)
        return { data: (this.cache = data), migration: report, warning }
      } catch (e) {
        // The v1 key is left as it is, so nothing is lost.
        warning = `Your earlier data couldn't be upgraded (${(e as Error).message}). It is still stored, untouched.`
      }
    }

    const empty = createEmptyAppData()
    if (warning) this.write(empty) // avoid showing the same warning on every load
    return { data: (this.cache = empty), warning }
  }

  async save(tx: Transaction): Promise<AppData> {
    const data = this.read()
    const idx = data.transactions.findIndex((t) => t.id === tx.id)
    const transactions =
      idx === -1 ? [tx, ...data.transactions] : data.transactions.map((t, i) => (i === idx ? tx : t))
    return this.commit({ ...data, transactions })
  }

  async remove(id: string): Promise<AppData> {
    const data = this.read()
    return this.commit({ ...data, transactions: data.transactions.filter((t) => t.id !== id) })
  }

  async updateSettings(patch: Partial<Settings>): Promise<AppData> {
    const data = this.read()
    return this.commit({ ...data, settings: { ...data.settings, ...patch } })
  }

  async exportData(): Promise<string> {
    return JSON.stringify(this.read(), null, 2)
  }

  async importData(json: string): Promise<ImportResult> {
    const { data, report } = migrateToLatest(parseJSON(json))
    const previous = this.storage.getItem(STORAGE_KEY)
    if (previous !== null) this.storage.setItem(PRE_RESTORE_KEY, previous)
    this.commit(data)
    return { data, migration: report }
  }

  // ---- internals ----

  private read(): AppData {
    // Re-read storage, so a change made in another tab isn't overwritten with stale data.
    const raw = this.storage.getItem(STORAGE_KEY)
    if (raw !== null) {
      try {
        return (this.cache = JSON.parse(raw) as AppData)
      } catch {
        /* fall through to cache */
      }
    }
    return this.cache ?? createEmptyAppData()
  }

  private commit(data: AppData): AppData {
    this.write(data)
    return (this.cache = data)
  }

  private write(data: AppData) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(data))
  }
}

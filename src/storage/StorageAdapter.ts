import type { AppData, Settings, Transaction } from '@/domain/types'
import type { MigrationReport } from './migrations'

export type LoadResult = {
  data: AppData
  /** Set when older data was upgraded during this load. */
  migration?: MigrationReport
  /** Set when stored data couldn't be read. The raw copy is kept under another key. */
  warning?: string
}

export type ImportResult = { data: AppData; migration?: MigrationReport }

/**
 * The only way the UI touches persisted data. Everything is async, so a
 * Dexie (IndexedDB) or cloud backend can implement this later with no UI changes.
 * Mutations return the full updated AppData so callers can't drift from storage.
 */
export interface StorageAdapter {
  getAll(): Promise<LoadResult>
  /** Insert, or replace by id. */
  save(tx: Transaction): Promise<AppData>
  remove(id: string): Promise<AppData>
  updateSettings(patch: Partial<Settings>): Promise<AppData>
  /** A JSON backup of everything. */
  exportData(): Promise<string>
  /** Validates (and migrates if needed) a backup, then replaces all data with it. Throws MigrationError if invalid. */
  importData(json: string): Promise<ImportResult>
}

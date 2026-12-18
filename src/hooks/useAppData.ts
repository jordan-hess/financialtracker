'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ParsedTransactionForm } from '@/domain/schemas'
import { DEFAULT_ACCOUNT_ID, type AppData, type Settings, type Transaction } from '@/domain/types'
import { newId } from '@/lib/id'
import { LocalStorageAdapter } from '@/storage/localStorageAdapter'
import type { MigrationReport } from '@/storage/migrations'
import type { StorageAdapter } from '@/storage/StorageAdapter'

export type AppDataState =
  | { status: 'loading'; data: null }
  | { status: 'ready'; data: AppData }

export type LoadNotice = { migration?: MigrationReport; warning?: string }

/**
 * The React side of the storage layer. Components never import an adapter
 * directly. To switch to Dexie or a cloud backend, pass a different adapter here.
 */
export function useAppData(createAdapter: () => StorageAdapter = () => new LocalStorageAdapter()) {
  const adapterRef = useRef<StorageAdapter | null>(null)
  const [state, setState] = useState<AppDataState>({ status: 'loading', data: null })
  const [notice, setNotice] = useState<LoadNotice | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const adapter = createAdapter()
    adapterRef.current = adapter
    adapter
      .getAll()
      .then(({ data, migration, warning }) => {
        if (cancelled) return
        setState({ status: 'ready', data })
        if (migration || warning) setNotice({ migration, warning })
      })
      .catch((e: unknown) => !cancelled && setError(`Couldn't load your data: ${(e as Error).message}`))
    return () => {
      cancelled = true
    }
    // The adapter is created once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Runs a storage operation and publishes the new data, or reports a write error. */
  const run = useCallback(async (op: (a: StorageAdapter) => Promise<AppData>) => {
    const adapter = adapterRef.current
    if (!adapter) throw new Error('Storage not ready')
    try {
      const data = await op(adapter)
      setState({ status: 'ready', data })
      setError(null)
      return data
    } catch (e) {
      setError(`Couldn't save: ${(e as Error).message}`)
      throw e
    }
  }, [])

  const addTransaction = useCallback(
    (input: ParsedTransactionForm) => {
      const now = new Date().toISOString()
      const tx: Transaction = {
        id: newId(),
        type: input.type,
        amountCents: input.amount,
        categoryId: input.categoryId,
        accountId: DEFAULT_ACCOUNT_ID,
        date: input.date,
        ...(input.note ? { note: input.note } : {}),
        createdAt: now,
        updatedAt: now,
      }
      return run((a) => a.save(tx)).then(() => tx)
    },
    [run],
  )

  const updateTransaction = useCallback(
    (existing: Transaction, input: ParsedTransactionForm) => {
      const { note: _oldNote, ...rest } = existing
      void _oldNote
      const tx: Transaction = {
        ...rest,
        type: input.type,
        amountCents: input.amount,
        categoryId: input.categoryId,
        date: input.date,
        ...(input.note ? { note: input.note } : {}),
        updatedAt: new Date().toISOString(),
      }
      return run((a) => a.save(tx)).then(() => tx)
    },
    [run],
  )

  const removeTransaction = useCallback((id: string) => run((a) => a.remove(id)), [run])

  /** Puts a deleted transaction back exactly as it was (used by Undo). */
  const restoreTransaction = useCallback((tx: Transaction) => run((a) => a.save(tx)), [run])

  const updateSettings = useCallback((patch: Partial<Settings>) => run((a) => a.updateSettings(patch)), [run])

  const exportBackup = useCallback(async () => {
    const adapter = adapterRef.current
    if (!adapter) throw new Error('Storage not ready')
    return adapter.exportData()
  }, [])

  const importBackup = useCallback(
    async (json: string) => {
      let migration: MigrationReport | undefined
      await run(async (a) => {
        const res = await a.importData(json)
        migration = res.migration
        return res.data
      })
      return { migration }
    },
    [run],
  )

  return {
    ...state,
    notice,
    dismissNotice: () => setNotice(null),
    error,
    dismissError: () => setError(null),
    addTransaction,
    updateTransaction,
    removeTransaction,
    restoreTransaction,
    updateSettings,
    exportBackup,
    importBackup,
  }
}

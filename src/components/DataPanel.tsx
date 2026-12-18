'use client'
import { useId, useRef, useState, type ChangeEvent } from 'react'
import { formatDate, todayISO, toLocalISODate } from '@/domain/dates'
import type { AppData } from '@/domain/types'
import { transactionsToCsv } from '@/lib/csv'
import { downloadText } from '@/lib/download'
import { parseJSON } from '@/storage/localStorageAdapter'
import { migrateToLatest, MigrationError } from '@/storage/migrations'

type Props = {
  data: AppData
  exportBackup: () => Promise<string>
  importBackup: (json: string) => Promise<unknown>
  onBackedUp: () => Promise<unknown>
  onRestored: (count: number) => void
}

type Preview = { fileName: string; json: string; transactions: number; categories: number; from?: number }

export default function DataPanel({ data, exportBackup, importBackup, onBackedUp, onRestored }: Props) {
  const id = useId()
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [importError, setImportError] = useState<{ message: string; details: string[] } | null>(null)
  const [busy, setBusy] = useState(false)

  const lastBackup = data.settings.lastBackupAt

  function exportCsv() {
    downloadText(`transactions-${todayISO()}.csv`, transactionsToCsv(data.transactions, data.categories), 'text/csv;charset=utf-8')
  }

  async function backup() {
    downloadText(`budget-tracker-backup-${todayISO()}.json`, await exportBackup(), 'application/json')
    await onBackedUp()
  }

  async function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // allow choosing the same file again
    setPreview(null)
    setImportError(null)
    if (!file) return
    if (file.size > 20 * 1024 * 1024) {
      setImportError({ message: 'That file is too large to be a Budget Tracker backup.', details: [] })
      return
    }
    try {
      const json = await file.text()
      // Validate before anything is replaced.
      const { data: incoming, report } = migrateToLatest(parseJSON(json))
      setPreview({
        fileName: file.name,
        json,
        transactions: incoming.transactions.length,
        categories: incoming.categories.length,
        from: report?.from,
      })
    } catch (err) {
      setImportError(
        err instanceof MigrationError
          ? { message: err.message, details: err.details }
          : { message: `Couldn't read the file: ${(err as Error).message}`, details: [] },
      )
    }
  }

  async function confirmRestore() {
    if (!preview) return
    setBusy(true)
    try {
      await importBackup(preview.json)
      onRestored(preview.transactions)
      setPreview(null)
    } catch (err) {
      setImportError({ message: (err as Error).message, details: (err as MigrationError).details ?? [] })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card space-y-4" aria-labelledby={`${id}-title`}>
      <div>
        <h2 id={`${id}-title`} className="card-title">
          Your data
        </h2>
        <p className="mt-1 text-sm text-gray-300">
          Everything is stored only in this browser. Last backup:{' '}
          <span className="text-white" data-testid="last-backup">
            {lastBackup ? formatDate(toLocalISODate(new Date(lastBackup))) : 'never'}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={backup}>
          Download backup (JSON)
        </button>
        <button type="button" className="btn-secondary" onClick={exportCsv} disabled={data.transactions.length === 0}>
          Export CSV
        </button>
        <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
          Restore from backup…
        </button>
        <label htmlFor={`${id}-file`} className="sr-only">
          Backup file to restore
        </label>
        <input
          ref={fileRef}
          id={`${id}-file`}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          onChange={chooseFile}
          data-testid="restore-input"
        />
      </div>

      {importError && (
        <div role="alert" className="rounded-lg border border-red-400/60 bg-red-950/40 p-3 text-sm">
          <p className="font-medium text-red-200">Restore failed: {importError.message}</p>
          {importError.details.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-red-200/90">
              {importError.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-gray-300">Nothing was changed.</p>
        </div>
      )}

      {preview && (
        <div role="alertdialog" aria-labelledby={`${id}-confirm`} className="rounded-lg border border-amber-400/60 bg-amber-950/30 p-3 text-sm">
          <p id={`${id}-confirm`} className="font-medium text-amber-100">
            Replace your data with &ldquo;{preview.fileName}&rdquo;?
          </p>
          <p className="mt-1 text-gray-200">
            The backup has {preview.transactions} transaction{preview.transactions === 1 ? '' : 's'} and {preview.categories}{' '}
            categories{preview.from === 1 ? ' (from v1, will be upgraded)' : ''}. This replaces your current{' '}
            {data.transactions.length} transaction{data.transactions.length === 1 ? '' : 's'}. A copy of your current data is kept in
            the browser just in case.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn-primary" onClick={confirmRestore} disabled={busy}>
              Replace my data
            </button>
            <button type="button" className="btn-secondary" onClick={() => setPreview(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

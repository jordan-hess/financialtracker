'use client'
import { useCallback, useMemo, useState } from 'react'
import Banner from '@/components/Banner'
import DataPanel from '@/components/DataPanel'
import MonthSwitcher from '@/components/MonthSwitcher'
import SpendingChart, { SpendingChartSkeleton } from '@/components/SpendingChart'
import SummaryCards, { SummaryCardsSkeleton } from '@/components/SummaryCards'
import Toast, { type ToastMessage } from '@/components/Toast'
import TransactionForm, { TransactionFormSkeleton } from '@/components/TransactionForm'
import TransactionList, { TransactionListSkeleton } from '@/components/TransactionList'
import { needsBackupReminder } from '@/domain/backup'
import { currentMonth, todayISO, type Period } from '@/domain/dates'
import type { ParsedTransactionForm } from '@/domain/schemas'
import {
  applyQuery,
  computeTotals,
  EMPTY_QUERY,
  expenseByCategory,
  filterByPeriod,
  recentNotes,
  type ListQuery,
} from '@/domain/selectors'
import type { AppData, Transaction } from '@/domain/types'
import { useAppData } from '@/hooks/useAppData'
import { downloadText } from '@/lib/download'

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-5xl space-y-4 px-4 pb-28 pt-6 sm:space-y-6 sm:py-8">
        <header>
          <h1 className="text-2xl font-bold sm:text-3xl">Budget Tracker</h1>
          <p className="mt-1 text-gray-300">Track your income and expenses</p>
        </header>
        {children}
      </div>
    </main>
  )
}

export default function Home() {
  const app = useAppData()

  if (app.status === 'loading') {
    return (
      <Shell>
        {app.error ? (
          <Banner tone="error">{app.error}</Banner>
        ) : (
          <div aria-busy="true" aria-label="Loading your data" className="space-y-4 sm:space-y-6">
            <div className="skeleton h-10 w-64" />
            <SummaryCardsSkeleton />
            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
              <TransactionFormSkeleton />
              <SpendingChartSkeleton />
            </div>
            <TransactionListSkeleton />
          </div>
        )}
      </Shell>
    )
  }

  return (
    <Shell>
      <Dashboard data={app.data} app={app} />
    </Shell>
  )
}

type App = ReturnType<typeof useAppData>

function Dashboard({ data, app }: { data: AppData; app: App }) {
  const monthStartDay = data.settings.monthStartDay
  const thisMonth = currentMonth(monthStartDay)
  const [period, setPeriod] = useState<Period>({ kind: 'month', month: thisMonth })
  const [lastMonth, setLastMonth] = useState(thisMonth)
  const [query, setQuery] = useState<ListQuery>(EMPTY_QUERY)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [reminderSnoozed, setReminderSnoozed] = useState(false)

  const showToast = useCallback((t: Omit<ToastMessage, 'id'>) => setToast({ ...t, id: Date.now() }), [])

  const inPeriod = useMemo(
    () => filterByPeriod(data.transactions, period, monthStartDay),
    [data.transactions, period, monthStartDay],
  )
  const totals = useMemo(() => computeTotals(inPeriod), [inPeriod])
  const byCategory = useMemo(() => expenseByCategory(inPeriod), [inPeriod])
  const listed = useMemo(() => applyQuery(inPeriod, query, data.categories), [inPeriod, query, data.categories])
  const suggestions = useMemo(() => recentNotes(data.transactions), [data.transactions])

  function changePeriod(p: Period) {
    if (p.kind === 'month') setLastMonth(p.month)
    setPeriod(p)
  }

  async function handleSubmit(values: ParsedTransactionForm) {
    if (editing) {
      await app.updateTransaction(editing, values)
      setEditing(null)
      showToast({ message: 'Changes saved' })
    } else {
      await app.addTransaction(values)
      showToast({ message: 'Transaction added' })
    }
  }

  async function handleDelete(t: Transaction) {
    await app.removeTransaction(t.id)
    if (editing?.id === t.id) setEditing(null)
    showToast({
      message: 'Transaction deleted',
      actionLabel: 'Undo',
      onAction: () => void app.restoreTransaction(t),
      duration: 5000,
    })
  }

  const markBackedUp = () => app.updateSettings({ lastBackupAt: new Date().toISOString() })

  async function backupNow() {
    downloadText(`budget-tracker-backup-${todayISO()}.json`, await app.exportBackup(), 'application/json')
    await markBackedUp()
  }

  const migration = app.notice?.migration

  return (
    <>
      {app.error && (
        <Banner tone="error" onDismiss={app.dismissError}>
          {app.error}
        </Banner>
      )}

      {app.notice?.warning && (
        <Banner tone="warn" onDismiss={app.dismissNotice}>
          {app.notice.warning}
        </Banner>
      )}

      {migration && (
        <Banner tone="info" onDismiss={app.dismissNotice}>
          <p>
            Budget Tracker has been upgraded. All {migration.transactionCount} of your transactions were carried over.
          </p>
          {migration.issues.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-amber-200">
                {migration.issues.length} item{migration.issues.length === 1 ? '' : 's'} needed fixing (nothing was deleted)
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-gray-300">
                {migration.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </details>
          )}
        </Banner>
      )}

      {!reminderSnoozed && needsBackupReminder(data) && (
        <Banner
          tone="warn"
          actions={
            <>
              <button type="button" className="btn-primary" onClick={backupNow}>
                Back up now
              </button>
              <button type="button" className="btn-ghost" onClick={() => setReminderSnoozed(true)}>
                Later
              </button>
            </>
          }
        >
          You haven&apos;t backed up in over 30 days. Your data lives only in this browser, so clearing site data would erase
          it.
        </Banner>
      )}

      <MonthSwitcher period={period} current={thisMonth} lastMonth={lastMonth} onChange={changePeriod} />

      <SummaryCards totals={totals} />

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        <TransactionForm
          key={editing?.id ?? 'new'}
          categories={data.categories}
          suggestions={suggestions}
          editing={editing}
          onSubmit={handleSubmit}
          onCancelEdit={() => setEditing(null)}
        />
        <SpendingChart totals={byCategory} categories={data.categories} />
      </div>

      <TransactionList
        transactions={listed}
        periodCount={inPeriod.length}
        categories={data.categories}
        query={query}
        onQueryChange={setQuery}
        editingId={editing?.id ?? null}
        onEdit={setEditing}
        onDelete={handleDelete}
      />

      <DataPanel
        data={data}
        exportBackup={app.exportBackup}
        importBackup={app.importBackup}
        onBackedUp={markBackedUp}
        onRestored={(n) => {
          setEditing(null)
          showToast({ message: `Backup restored: ${n} transaction${n === 1 ? '' : 's'}` })
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  )
}

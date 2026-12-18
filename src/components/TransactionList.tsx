'use client'
import { useId, useState } from 'react'
import { categoryMap, FALLBACK_CATEGORY_COLOR } from '@/domain/categories'
import { formatDate } from '@/domain/dates'
import { formatCents } from '@/domain/money'
import { EMPTY_QUERY, isQueryActive, type ListQuery, type SortKey } from '@/domain/selectors'
import type { Category, Transaction } from '@/domain/types'

type Props = {
  /** Already filtered by query and period, and sorted. */
  transactions: Transaction[]
  /** How many transactions are in the period before search and filters. */
  periodCount: number
  categories: Category[]
  query: ListQuery
  onQueryChange: (q: ListQuery) => void
  editingId: string | null
  onEdit: (t: Transaction) => void
  onDelete: (t: Transaction) => void
}

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'date-desc', label: 'Newest first' },
  { value: 'date-asc', label: 'Oldest first' },
  { value: 'amount-desc', label: 'Largest amount' },
  { value: 'amount-asc', label: 'Smallest amount' },
]

export default function TransactionList({
  transactions,
  periodCount,
  categories,
  query,
  onQueryChange,
  editingId,
  onEdit,
  onDelete,
}: Props) {
  const id = useId()
  const [showFilters, setShowFilters] = useState(false)
  const cats = categoryMap(categories)
  const active = isQueryActive(query)
  const set = (patch: Partial<ListQuery>) => onQueryChange({ ...query, ...patch })
  const filterCount = [query.type !== 'all', query.categoryId !== 'all', query.from || query.to].filter(Boolean).length

  return (
    <section className="card" aria-labelledby={`${id}-title`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={`${id}-title`} className="card-title">
          Transactions
        </h2>
        <p className="text-sm text-gray-300" aria-live="polite" data-testid="list-count">
          {active ? `Showing ${transactions.length} of ${periodCount}` : `${periodCount} in this period`}
        </p>
      </div>

      {/* Toolbar */}
      <div className="mb-4 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <label htmlFor={`${id}-search`} className="sr-only">
              Search descriptions and categories
            </label>
            <input
              id={`${id}-search`}
              type="search"
              placeholder="Search…"
              value={query.search}
              onChange={(e) => set({ search: e.target.value })}
              className="input"
            />
          </div>
          <div className="flex gap-2">
            <label htmlFor={`${id}-sort`} className="sr-only">
              Sort by
            </label>
            <select
              id={`${id}-sort`}
              value={query.sort}
              onChange={(e) => set({ sort: e.target.value as SortKey })}
              className="input sm:w-44"
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-secondary shrink-0"
              aria-expanded={showFilters}
              aria-controls={`${id}-filters`}
              onClick={() => setShowFilters((s) => !s)}
            >
              Filters{filterCount > 0 && ` (${filterCount})`}
            </button>
          </div>
        </div>

        {showFilters && (
          <div id={`${id}-filters`} className="grid grid-cols-2 gap-3 rounded-lg bg-gray-900/40 p-3 sm:grid-cols-4">
            <div>
              <label htmlFor={`${id}-type`} className="field-label">
                Type
              </label>
              <select
                id={`${id}-type`}
                value={query.type}
                onChange={(e) => set({ type: e.target.value as ListQuery['type'] })}
                className="input"
              >
                <option value="all">All</option>
                <option value="expense">Expenses</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-category`} className="field-label">
                Category
              </label>
              <select
                id={`${id}-category`}
                value={query.categoryId}
                onChange={(e) => set({ categoryId: e.target.value })}
                className="input"
              >
                <option value="all">All</option>
                {categories
                  .filter((c) => query.type === 'all' || c.type === query.type)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-from`} className="field-label">
                From
              </label>
              <input
                id={`${id}-from`}
                type="date"
                value={query.from}
                max={query.to || undefined}
                onChange={(e) => set({ from: e.target.value })}
                className="input"
              />
            </div>
            <div>
              <label htmlFor={`${id}-to`} className="field-label">
                To
              </label>
              <input
                id={`${id}-to`}
                type="date"
                value={query.to}
                min={query.from || undefined}
                onChange={(e) => set({ to: e.target.value })}
                className="input"
              />
            </div>
            {active && (
              <button
                type="button"
                className="btn-ghost col-span-2 justify-self-start sm:col-span-4"
                onClick={() => onQueryChange({ ...EMPTY_QUERY, sort: query.sort })}
              >
                Clear search and filters
              </button>
            )}
          </div>
        )}
      </div>

      {transactions.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400">
          {periodCount === 0 ? 'No transactions in this period yet.' : 'No transactions match your search or filters.'}
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Transactions">
          {transactions.map((t) => {
            const cat = cats.get(t.categoryId)
            const isIncome = t.type === 'income'
            const label = `${cat?.name ?? 'Unknown'}${t.note ? `, ${t.note}` : ''}, ${isIncome ? 'income' : 'expense'} ${formatCents(t.amountCents)}, ${formatDate(t.date)}`
            return (
              <li
                key={t.id}
                className={`flex items-center gap-1 rounded-lg bg-gray-700 ${editingId === t.id ? 'ring-2 ring-blue-400' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => onEdit(t)}
                  aria-label={`Edit: ${label}`}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-3 text-left hover:bg-gray-600/50"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base"
                    style={{ background: `${cat?.color ?? FALLBACK_CATEGORY_COLOR}33` }}
                  >
                    {cat?.icon ?? '🏷️'}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-white">{t.note || cat?.name}</span>
                    <span className="block text-xs text-gray-300">
                      {t.note ? `${cat?.name} · ` : ''}
                      {formatDate(t.date)}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-sm font-semibold tabular-nums ${isIncome ? 'text-green-400' : 'text-red-300'}`}
                  >
                    {isIncome ? '+' : '−'}
                    {formatCents(t.amountCents)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(t)}
                  aria-label={`Delete: ${label}`}
                  className="mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xl leading-none text-gray-300 hover:bg-gray-600 hover:text-red-300"
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function TransactionListSkeleton() {
  return (
    <div className="card space-y-2" aria-hidden="true">
      <div className="skeleton mb-4 h-5 w-32" />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="skeleton h-14 w-full rounded-lg" />
      ))}
    </div>
  )
}

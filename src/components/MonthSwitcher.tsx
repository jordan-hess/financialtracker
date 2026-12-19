'use client'
import { formatMonthLabel, shiftMonth, type Period } from '@/domain/dates'

type Props = {
  period: Period
  /** The month to return to from "All time", and the month "This month" jumps to. */
  current: string
  lastMonth: string
  onChange: (p: Period) => void
}

export default function MonthSwitcher({ period, current, lastMonth, onChange }: Props) {
  const isAll = period.kind === 'all'
  const month = period.kind === 'month' ? period.month : lastMonth
  const label = isAll ? 'All time' : formatMonthLabel(month)

  return (
    <nav aria-label="Period" className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="btn-ghost h-10 w-10 px-0 text-xl"
          aria-label="Previous month"
          onClick={() => onChange({ kind: 'month', month: isAll ? month : shiftMonth(month, -1) })}
        >
          ‹
        </button>
        <h2 className="min-w-28 text-center text-lg font-semibold" aria-live="polite" data-testid="period-label">
          {label}
        </h2>
        <button
          type="button"
          className="btn-ghost h-10 w-10 px-0 text-xl"
          aria-label="Next month"
          onClick={() => onChange({ kind: 'month', month: isAll ? month : shiftMonth(month, 1) })}
        >
          ›
        </button>
      </div>
      <div className="flex items-center gap-2">
        {!isAll && month !== current && (
          <button type="button" className="btn-ghost" onClick={() => onChange({ kind: 'month', month: current })}>
            This month
          </button>
        )}
        <button
          type="button"
          aria-pressed={isAll}
          className={isAll ? 'btn bg-blue-700 text-white' : 'btn-secondary'}
          onClick={() => onChange(isAll ? { kind: 'month', month } : { kind: 'all' })}
        >
          All time
        </button>
      </div>
    </nav>
  )
}

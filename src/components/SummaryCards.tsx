import { formatCents } from '@/domain/money'
import type { Totals } from '@/domain/selectors'

const tones = {
  green: { border: 'border-green-500', text: 'text-green-400' },
  red: { border: 'border-red-500', text: 'text-red-400' },
  blue: { border: 'border-blue-500', text: 'text-blue-300' },
} as const

function SummaryCard({ label, cents, tone }: { label: string; cents: number; tone: keyof typeof tones }) {
  const { border, text } = tones[tone]
  return (
    <div className={`card border-l-4 ${border}`}>
      <p className="text-sm font-medium uppercase tracking-wide text-gray-300">{label}</p>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${text}`}>{formatCents(cents)}</p>
    </div>
  )
}

export default function SummaryCards({ totals }: { totals: Totals }) {
  return (
    <section aria-label="Summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      <SummaryCard label="Income" cents={totals.incomeCents} tone="green" />
      <SummaryCard label="Expenses" cents={totals.expenseCents} tone="red" />
      <SummaryCard label="Balance" cents={totals.balanceCents} tone={totals.balanceCents < 0 ? 'red' : 'blue'} />
    </section>
  )
}

export function SummaryCardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card border-l-4 border-gray-700">
          <div className="skeleton h-4 w-20" />
          <div className="skeleton mt-3 h-7 w-32" />
        </div>
      ))}
    </div>
  )
}

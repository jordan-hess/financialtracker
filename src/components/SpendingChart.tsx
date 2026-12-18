'use client'
import { useState } from 'react'
import { ArcElement, Chart as ChartJS, Legend, Tooltip, type ChartOptions } from 'chart.js'
import { Doughnut } from 'react-chartjs-2'
import { categoryMap, FALLBACK_CATEGORY_COLOR } from '@/domain/categories'
import { formatCents } from '@/domain/money'
import type { CategoryTotal } from '@/domain/selectors'
import type { Category } from '@/domain/types'

ChartJS.register(ArcElement, Tooltip, Legend)

const options: ChartOptions<'doughnut'> = {
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom', labels: { color: '#d1d5db', padding: 16, font: { size: 12 } } },
    tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${formatCents(ctx.raw as number)}` } },
  },
}

type Props = { totals: CategoryTotal[]; categories: Category[] }

export default function SpendingChart({ totals, categories }: Props) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const cats = categoryMap(categories)
  const rows = totals.map((t) => ({
    ...t,
    name: cats.get(t.categoryId)?.name ?? 'Unknown',
    color: cats.get(t.categoryId)?.color ?? FALLBACK_CATEGORY_COLOR,
  }))
  const sum = rows.reduce((s, r) => s + r.cents, 0)
  const summary = rows.map((r) => `${r.name} ${formatCents(r.cents)}`).join(', ')

  return (
    <section className="card flex flex-col" aria-labelledby="spending-title">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 id="spending-title" className="card-title">
          Spending by category
        </h2>
        {rows.length > 0 && (
          <div role="group" aria-label="Display as" className="flex overflow-hidden rounded-lg border border-gray-600">
            {(['chart', 'table'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`px-3 py-1 text-sm capitalize ${view === v ? 'bg-gray-600 text-white' : 'text-gray-300 hover:bg-gray-700'}`}
              >
                {v}
              </button>
            ))}
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="flex h-56 items-center justify-center">
          <p className="text-sm text-gray-400">No expenses in this period</p>
        </div>
      ) : view === 'chart' ? (
        <div className="h-64">
          <Doughnut
            data={{
              labels: rows.map((r) => r.name),
              datasets: [
                { data: rows.map((r) => r.cents), backgroundColor: rows.map((r) => r.color), borderColor: '#1f2937', borderWidth: 2 },
              ],
            }}
            options={options}
            role="img"
            aria-label={`Spending by category: ${summary}`}
          />
        </div>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">Spending by category</caption>
          <thead>
            <tr className="border-b border-gray-700 text-left text-gray-300">
              <th scope="col" className="py-2 font-medium">Category</th>
              <th scope="col" className="py-2 text-right font-medium">Amount</th>
              <th scope="col" className="py-2 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.categoryId} className="border-b border-gray-700/60">
                <th scope="row" className="py-2 text-left font-normal">
                  <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: r.color }} aria-hidden="true" />
                  {r.name}
                </th>
                <td className="py-2 text-right tabular-nums">{formatCents(r.cents)}</td>
                <td className="py-2 text-right tabular-nums text-gray-300">{Math.round((r.cents / sum) * 100)}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="py-2 text-left">Total</th>
              <td className="py-2 text-right font-semibold tabular-nums">{formatCents(sum)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  )
}

export function SpendingChartSkeleton() {
  return (
    <div className="card" aria-hidden="true">
      <div className="skeleton h-5 w-44" />
      <div className="mx-auto mt-8 h-44 w-44 animate-pulse rounded-full border-[28px] border-gray-700" />
    </div>
  )
}

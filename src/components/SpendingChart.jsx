'use client'
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js'
import { Doughnut } from 'react-chartjs-2'
import { EXPENSE_CATEGORIES, CHART_PALETTE } from '@/lib/categories'

ChartJS.register(ArcElement, Tooltip, Legend)

const options = {
  plugins: {
    legend: {
      position: 'bottom',
      labels: { color: '#d1d5db', padding: 16, font: { size: 12 } },
    },
  },
  maintainAspectRatio: false,
}

export default function SpendingChart({ categoryTotals }) {
  const labels = Object.keys(categoryTotals)

  if (labels.length === 0) {
    return (
      <div className="bg-gray-800 rounded-xl p-6 flex flex-col">
        <h2 className="text-lg font-semibold text-white mb-4">Spending by Category</h2>
        <div className="flex-1 flex items-center justify-center h-56">
          <p className="text-gray-500 text-sm">Add expenses to see the chart</p>
        </div>
      </div>
    )
  }

  const data = {
    labels,
    datasets: [
      {
        data: Object.values(categoryTotals),
        backgroundColor: labels.map(
          (label) => CHART_PALETTE[EXPENSE_CATEGORIES.indexOf(label)] ?? '#6b7280'
        ),
        borderColor: '#1f2937',
        borderWidth: 2,
      },
    ],
  }

  return (
    <div className="bg-gray-800 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Spending by Category</h2>
      <div className="h-64">
        <Doughnut data={data} options={options} />
      </div>
    </div>
  )
}

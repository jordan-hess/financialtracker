import { formatCurrency } from '@/lib/formatters'

const styles = {
  green: { border: 'border-green-500', text: 'text-green-400' },
  red: { border: 'border-red-500', text: 'text-red-400' },
  blue: { border: 'border-blue-500', text: 'text-blue-400' },
}

export default function SummaryCard({ label, amount, color }) {
  const { border, text } = styles[color]
  return (
    <div className={`bg-gray-800 rounded-xl p-6 border-l-4 ${border}`}>
      <p className="text-gray-400 text-sm font-medium uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold mt-2 ${text}`}>{formatCurrency(amount)}</p>
    </div>
  )
}

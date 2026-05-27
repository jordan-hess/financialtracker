import SummaryCard from './SummaryCard'

export default function SummaryCards({ totalIncome, totalExpenses, balance }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <SummaryCard label="Total Income" amount={totalIncome} color="green" />
      <SummaryCard label="Total Expenses" amount={totalExpenses} color="red" />
      <SummaryCard label="Balance" amount={balance} color="blue" />
    </div>
  )
}

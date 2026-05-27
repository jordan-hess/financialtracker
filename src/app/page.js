'use client'
import { useTransactions } from '@/hooks/useTransactions'
import SummaryCards from '@/components/SummaryCards'
import TransactionForm from '@/components/TransactionForm'
import SpendingChart from '@/components/SpendingChart'
import TransactionList from '@/components/TransactionList'

export default function Home() {
  const {
    transactions,
    addTransaction,
    deleteTransaction,
    totalIncome,
    totalExpenses,
    balance,
    categoryTotals,
  } = useTransactions()

  return (
    <main className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Budget Tracker</h1>
          <p className="text-gray-400 mt-1">Track your income and expenses</p>
        </div>

        <SummaryCards
          totalIncome={totalIncome}
          totalExpenses={totalExpenses}
          balance={balance}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <TransactionForm onAdd={addTransaction} />
          <SpendingChart categoryTotals={categoryTotals} />
        </div>

        <TransactionList transactions={transactions} onDelete={deleteTransaction} />
      </div>
    </main>
  )
}

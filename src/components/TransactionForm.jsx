'use client'
import { useState } from 'react'
import { INCOME_CATEGORIES, EXPENSE_CATEGORIES } from '@/lib/categories'

const today = () => new Date().toISOString().split('T')[0]

export default function TransactionForm({ onAdd }) {
  const [type, setType] = useState('expense')
  const [form, setForm] = useState({ category: '', amount: '', description: '', date: today() })

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  function handleTypeChange(newType) {
    setType(newType)
    setForm((f) => ({ ...f, category: '' }))
  }

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.category || !form.amount || !form.date) return
    onAdd({ type, ...form })
    setForm({ category: '', amount: '', description: '', date: today() })
  }

  return (
    <form onSubmit={handleSubmit} className="bg-gray-800 rounded-xl p-6 space-y-4">
      <h2 className="text-lg font-semibold text-white">Add Transaction</h2>

      <div className="flex rounded-lg overflow-hidden border border-gray-600">
        {['expense', 'income'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleTypeChange(t)}
            className={`flex-1 py-2 text-sm font-medium capitalize transition-colors ${
              type === t
                ? t === 'income'
                  ? 'bg-green-600 text-white'
                  : 'bg-red-600 text-white'
                : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <select
        name="category"
        value={form.category}
        onChange={handleChange}
        required
        className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 border border-gray-600 focus:outline-none focus:border-blue-500"
      >
        <option value="">Select category</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <input
        type="number"
        name="amount"
        value={form.amount}
        onChange={handleChange}
        placeholder="Amount"
        min="0.01"
        step="0.01"
        required
        className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 border border-gray-600 focus:outline-none focus:border-blue-500 placeholder-gray-500"
      />

      <input
        type="text"
        name="description"
        value={form.description}
        onChange={handleChange}
        placeholder="Description (optional)"
        className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 border border-gray-600 focus:outline-none focus:border-blue-500 placeholder-gray-500"
      />

      <input
        type="date"
        name="date"
        value={form.date}
        onChange={handleChange}
        required
        className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 border border-gray-600 focus:outline-none focus:border-blue-500"
      />

      <button
        type="submit"
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg transition-colors"
      >
        Add Transaction
      </button>
    </form>
  )
}

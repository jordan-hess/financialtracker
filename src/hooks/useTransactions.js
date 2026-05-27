'use client'
import { useState, useMemo, useEffect } from 'react'

const STORAGE_KEY = 'ft_transactions'

function loadFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : []
  } catch {
    return []
  }
}

export function useTransactions() {
  const [transactions, setTransactions] = useState([])

  useEffect(() => {
    setTransactions(loadFromStorage())
  }, [])

  function save(next) {
    setTransactions(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function addTransaction({ type, category, amount, description, date }) {
    save([
      { id: crypto.randomUUID(), type, category, amount: Number(amount), description, date },
      ...transactions,
    ])
  }

  function deleteTransaction(id) {
    save(transactions.filter((t) => t.id !== id))
  }

  const totalIncome = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  )

  const totalExpenses = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions]
  )

  const balance = useMemo(() => totalIncome - totalExpenses, [totalIncome, totalExpenses])

  const categoryTotals = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => {
          acc[t.category] = (acc[t.category] || 0) + t.amount
          return acc
        }, {}),
    [transactions]
  )

  return { transactions, addTransaction, deleteTransaction, totalIncome, totalExpenses, balance, categoryTotals }
}

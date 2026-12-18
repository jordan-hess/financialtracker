// v2 data model. See README "Architecture" for the reasoning behind each choice.

export type TransactionType = 'income' | 'expense' | 'transfer'
export type CategoryType = 'income' | 'expense'

export type Transaction = {
  id: string
  type: TransactionType
  /** Always a positive integer number of cents. The sign comes from `type`. */
  amountCents: number
  categoryId: string
  /** Accounts arrive in Phase 4. Until then every transaction uses DEFAULT_ACCOUNT_ID. */
  accountId: string
  /** Local calendar date, 'YYYY-MM-DD'. */
  date: string
  note?: string
  recurringId?: string
  /** ISO timestamps. */
  createdAt: string
  updatedAt: string
}

export type Category = {
  id: string
  name: string
  type: CategoryType
  color: string
  icon: string
  archived: boolean
}

/** month = 'YYYY-MM' */
export type Budget = { categoryId: string; month: string; limitCents: number }

export type Recurring = {
  id: string
  template: Omit<Transaction, 'id' | 'date' | 'createdAt' | 'updatedAt'>
  frequency: 'weekly' | 'monthly' | 'yearly'
  nextDate: string
}

export type Goal = {
  id: string
  name: string
  targetCents: number
  savedCents: number
  targetDate?: string
}

export type Settings = {
  currency: string
  locale: string
  monthStartDay: number
  theme: 'dark' | 'light'
  /** ISO timestamp of the last full JSON backup. Drives the 30-day reminder. */
  lastBackupAt?: string
}

export type AppData = {
  version: 2
  transactions: Transaction[]
  categories: Category[]
  budgets: Budget[]
  recurring: Recurring[]
  goals: Goal[]
  settings: Settings
}

export const DEFAULT_ACCOUNT_ID = 'default'

import type { Category, CategoryType } from './types'

// Seeded from the v1 category lists. The IDs are stable: the v1 migration and
// future budgets refer to them, so never change an existing one.
export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat_food', name: 'Food', type: 'expense', color: '#ef4444', icon: '🍔', archived: false },
  { id: 'cat_rent', name: 'Rent', type: 'expense', color: '#f97316', icon: '🏠', archived: false },
  { id: 'cat_transport', name: 'Transport', type: 'expense', color: '#eab308', icon: '🚗', archived: false },
  { id: 'cat_entertainment', name: 'Entertainment', type: 'expense', color: '#22c55e', icon: '🎬', archived: false },
  { id: 'cat_healthcare', name: 'Healthcare', type: 'expense', color: '#06b6d4', icon: '💊', archived: false },
  { id: 'cat_shopping', name: 'Shopping', type: 'expense', color: '#8b5cf6', icon: '🛍️', archived: false },
  { id: 'cat_utilities', name: 'Utilities', type: 'expense', color: '#ec4899', icon: '💡', archived: false },
  { id: 'cat_other', name: 'Other', type: 'expense', color: '#9ca3af', icon: '📦', archived: false },
  { id: 'cat_salary', name: 'Salary', type: 'income', color: '#4ade80', icon: '💼', archived: false },
  { id: 'cat_freelance', name: 'Freelance', type: 'income', color: '#2dd4bf', icon: '🧑‍💻', archived: false },
  { id: 'cat_other_income', name: 'Other Income', type: 'income', color: '#a3e635', icon: '➕', archived: false },
]

export const FALLBACK_CATEGORY_COLOR = '#9ca3af'

export function categoriesOfType(categories: Category[], type: CategoryType): Category[] {
  return categories.filter((c) => c.type === type && !c.archived)
}

export function categoryMap(categories: Category[]): Map<string, Category> {
  return new Map(categories.map((c) => [c.id, c]))
}

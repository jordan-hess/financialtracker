import { DEFAULT_CATEGORIES } from '@/domain/categories'
import { isISODate, toLocalISODate, todayISO } from '@/domain/dates'
import { randsToCents } from '@/domain/money'
import { AppDataSchema } from '@/domain/schemas'
import { DEFAULT_ACCOUNT_ID, type AppData, type Category, type Transaction } from '@/domain/types'
import { newId } from '@/lib/id'

export const CURRENT_VERSION = 2

export type MigrationReport = {
  from: number
  to: typeof CURRENT_VERSION
  transactionCount: number
  /** Readable notes about rows that needed fixing. Empty when the data was clean. */
  issues: string[]
}

export class MigrationError extends Error {
  constructor(
    message: string,
    public readonly details: string[] = [],
  ) {
    super(message)
    this.name = 'MigrationError'
  }
}

export function createEmptyAppData(): AppData {
  return {
    version: 2,
    transactions: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    budgets: [],
    recurring: [],
    goals: [],
    settings: { currency: 'ZAR', locale: 'en-ZA', monthStartDay: 1, theme: 'dark' },
  }
}

/** v1 stored a bare array. v2 and later store an object with a numeric `version`. */
export function detectVersion(raw: unknown): number | null {
  if (Array.isArray(raw)) return 1
  if (raw && typeof raw === 'object' && 'version' in raw) {
    const v = (raw as { version: unknown }).version
    return typeof v === 'number' && Number.isInteger(v) ? v : null
  }
  return null
}

/**
 * Converts any supported stored or backup shape to the current AppData.
 * Throws MigrationError if the data can't be read. It never quietly
 * returns empty data in place of real data.
 */
export function migrateToLatest(raw: unknown): { data: AppData; report?: MigrationReport } {
  const version = detectVersion(raw)
  if (version === null) throw new MigrationError('This file is not Budget Tracker data.')
  if (version > CURRENT_VERSION) {
    throw new MigrationError(`This data was made by a newer version of the app (v${version}).`)
  }

  let data: unknown = raw
  let report: MigrationReport | undefined
  if (version === 1) {
    const res = migrateV1toV2(raw as unknown[])
    data = res.data
    report = { from: 1, to: 2, transactionCount: res.data.transactions.length, issues: res.issues }
  }
  // Add `if (version <= 2) data = migrateV2toV3(data)` etc. here as the schema grows.

  const parsed = AppDataSchema.safeParse(data)
  if (!parsed.success) {
    throw new MigrationError(
      'The data failed validation.',
      parsed.error.issues.slice(0, 10).map((i) => `${i.path.join('.')}: ${i.message}`),
    )
  }
  return { data: parsed.data as AppData, report }
}

// ---- v1 → v2 ----------------------------------------------------------------

type V1Row = {
  id?: unknown
  type?: unknown
  category?: unknown
  amount?: unknown
  description?: unknown
  date?: unknown
}

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'unnamed'
  )
}

/**
 * Converts v1's array of `{id, type, category, amount, description, date}` to v2.
 * Rule: no information is dropped. A value that can't be converted is kept in
 * the transaction's note, and the problem is reported in `issues`. The caller
 * also leaves the original v1 key in localStorage untouched.
 */
export function migrateV1toV2(rows: unknown[], now: Date = new Date()): { data: AppData; issues: string[] } {
  const data = createEmptyAppData()
  const issues: string[] = []
  const usedIds = new Set<string>()
  const migratedAt = now.toISOString()

  const findCategory = (name: string, type: 'income' | 'expense'): Category | undefined => {
    const lower = name.trim().toLowerCase()
    return (
      data.categories.find((c) => c.name.toLowerCase() === lower && c.type === type) ??
      data.categories.find((c) => c.name.toLowerCase() === lower)
    )
  }

  rows.forEach((value, index) => {
    const n = index + 1
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      issues.push(`Row ${n}: not a transaction (${JSON.stringify(value)}). Skipped.`)
      return
    }
    const row = value as V1Row
    const extraNotes: string[] = []

    // Category name first: it helps infer a missing type.
    const categoryName = typeof row.category === 'string' ? row.category.trim() : ''

    // Type
    let type: 'income' | 'expense'
    if (row.type === 'income' || row.type === 'expense') {
      type = row.type
    } else {
      const incomeMatch = DEFAULT_CATEGORIES.some(
        (c) => c.type === 'income' && c.name.toLowerCase() === categoryName.toLowerCase(),
      )
      type = incomeMatch ? 'income' : 'expense'
      issues.push(`Row ${n}: unknown type ${JSON.stringify(row.type)}, treated as ${type}.`)
    }

    // Category
    let category: Category | undefined
    if (categoryName === '') {
      category = data.categories.find((c) => c.id === (type === 'income' ? 'cat_other_income' : 'cat_other'))
      issues.push(`Row ${n}: missing category, filed under "${category?.name}".`)
    } else {
      category = findCategory(categoryName, type)
      if (!category) {
        // An unknown name becomes a custom category, so the grouping is kept.
        let id = `cat_v1_${slug(categoryName)}`
        while (data.categories.some((c) => c.id === id)) id += '_'
        category = { id, name: categoryName, type, color: '#9ca3af', icon: '🏷️', archived: false }
        data.categories.push(category)
        issues.push(`Row ${n}: unknown category "${categoryName}", created it as a custom category.`)
      }
    }

    // Amount (v1 stored float rands)
    const rawAmount = typeof row.amount === 'string' ? Number(row.amount) : row.amount
    let amountCents = 0
    if (typeof rawAmount === 'number' && Number.isFinite(rawAmount)) {
      amountCents = randsToCents(Math.abs(rawAmount))
      if (rawAmount < 0) issues.push(`Row ${n}: negative amount ${rawAmount}, stored as positive.`)
    } else {
      extraNotes.push(`[v1 amount: ${JSON.stringify(row.amount)}]`)
      issues.push(`Row ${n}: unreadable amount ${JSON.stringify(row.amount)}, set to R 0,00 (original kept in note).`)
    }

    // Date
    let date: string
    if (typeof row.date === 'string' && isISODate(row.date)) {
      date = row.date
    } else {
      const parsed = typeof row.date === 'string' ? new Date(row.date) : null
      if (parsed && !Number.isNaN(parsed.getTime())) {
        date = toLocalISODate(parsed)
      } else {
        date = todayISO(now)
        extraNotes.push(`[v1 date: ${JSON.stringify(row.date)}]`)
        issues.push(`Row ${n}: unreadable date ${JSON.stringify(row.date)}, set to today (original kept in note).`)
      }
    }

    // ID: must be unique, or edit and delete would affect the wrong row.
    let id = typeof row.id === 'string' && row.id.trim() ? row.id : ''
    if (!id || usedIds.has(id)) {
      if (id) issues.push(`Row ${n}: duplicate id ${id}, given a new one.`)
      id = newId()
    }
    usedIds.add(id)

    const description = typeof row.description === 'string' ? row.description.trim() : ''
    const note = [description, ...extraNotes].filter(Boolean).join(' ') || undefined

    const tx: Transaction = {
      id,
      type,
      amountCents,
      categoryId: category!.id,
      accountId: DEFAULT_ACCOUNT_ID,
      date,
      ...(note ? { note } : {}),
      // v1 kept no timestamps. Use the transaction date for createdAt, and record when it was migrated.
      createdAt: `${date}T00:00:00.000Z`,
      updatedAt: migratedAt,
    }
    data.transactions.push(tx)
  })

  return { data, issues }
}

import { z } from 'zod'
import { isISODate, todayISO } from './dates'
import { parseAmountToCents } from './money'

const isoDate = z.string().refine(isISODate, 'Enter a valid date')
const isoDateTime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid timestamp')
const cents = z.number().int().nonnegative()

// ---- Stored data (used to validate backups before restoring) ----------------

export const TransactionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['income', 'expense', 'transfer']),
  amountCents: cents,
  categoryId: z.string().min(1),
  accountId: z.string().min(1),
  date: isoDate,
  note: z.string().optional(),
  recurringId: z.string().optional(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
})

export const CategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(['income', 'expense']),
  color: z.string(),
  icon: z.string(),
  archived: z.boolean(),
})

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

export const BudgetSchema = z.object({ categoryId: z.string().min(1), month, limitCents: cents })

export const RecurringSchema = z.object({
  id: z.string().min(1),
  template: TransactionSchema.omit({ id: true, date: true, createdAt: true, updatedAt: true }),
  frequency: z.enum(['weekly', 'monthly', 'yearly']),
  nextDate: isoDate,
})

export const GoalSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  targetCents: cents,
  savedCents: cents,
  targetDate: isoDate.optional(),
})

export const SettingsSchema = z.object({
  currency: z.string().min(3),
  locale: z.string().min(2),
  monthStartDay: z.number().int().min(1).max(31),
  theme: z.enum(['dark', 'light']),
  lastBackupAt: isoDateTime.optional(),
})

export const AppDataSchema = z
  .object({
    version: z.literal(2),
    transactions: z.array(TransactionSchema),
    categories: z.array(CategorySchema),
    budgets: z.array(BudgetSchema),
    recurring: z.array(RecurringSchema),
    goals: z.array(GoalSchema),
    settings: SettingsSchema,
  })
  .superRefine((data, ctx) => {
    const ids = new Set(data.categories.map((c) => c.id))
    data.transactions.forEach((t, i) => {
      if (!ids.has(t.categoryId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['transactions', i, 'categoryId'],
          message: `Unknown category "${t.categoryId}"`,
        })
      }
    })
  })

// ---- Form input ------------------------------------------------------------

/** What the form holds: raw strings, exactly as typed. */
export type TransactionFormValues = {
  type: 'income' | 'expense'
  categoryId: string
  amount: string
  note: string
  date: string
}

export const TransactionFormSchema = z.object({
  type: z.enum(['income', 'expense']),
  categoryId: z.string().min(1, 'Choose a category'),
  amount: z
    .string()
    .trim()
    .min(1, 'Enter an amount')
    .transform((s, ctx) => {
      const c = parseAmountToCents(s)
      if (c === null) {
        ctx.addIssue({ code: 'custom', message: 'Enter a number like 120 or 120,50' })
        return z.NEVER
      }
      if (c <= 0) {
        ctx.addIssue({ code: 'custom', message: 'Amount must be more than R 0,00' })
        return z.NEVER
      }
      return c
    }),
  note: z
    .string()
    .trim()
    .max(200, 'Keep the description under 200 characters')
    .transform((s) => (s === '' ? undefined : s)),
  date: z
    .string()
    .transform((s) => s || todayISO())
    .refine(isISODate, 'Enter a valid date'),
})

export type ParsedTransactionForm = z.output<typeof TransactionFormSchema>
export type FormErrors = Partial<Record<keyof TransactionFormValues, string>>

export function validateTransactionForm(
  values: TransactionFormValues,
): { ok: true; value: ParsedTransactionForm } | { ok: false; errors: FormErrors } {
  const res = TransactionFormSchema.safeParse(values)
  if (res.success) return { ok: true, value: res.data }
  const errors: FormErrors = {}
  for (const issue of res.error.issues) {
    const key = issue.path[0] as keyof TransactionFormValues
    if (key && !errors[key]) errors[key] = issue.message
  }
  return { ok: false, errors }
}

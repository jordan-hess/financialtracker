'use client'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { categoriesOfType } from '@/domain/categories'
import { todayISO } from '@/domain/dates'
import { centsToDecimalString } from '@/domain/money'
import {
  validateTransactionForm,
  type FormErrors,
  type ParsedTransactionForm,
  type TransactionFormValues,
} from '@/domain/schemas'
import type { Category, Transaction } from '@/domain/types'

type Props = {
  categories: Category[]
  suggestions: string[]
  /** When set, the form edits this transaction. Otherwise it adds a new one. */
  editing: Transaction | null
  onSubmit: (values: ParsedTransactionForm) => Promise<unknown>
  onCancelEdit: () => void
}

const blank = (type: TransactionFormValues['type'] = 'expense'): TransactionFormValues => ({
  type,
  categoryId: '',
  amount: '',
  note: '',
  date: todayISO(),
})

function fromTransaction(t: Transaction): TransactionFormValues {
  return {
    type: t.type === 'income' ? 'income' : 'expense',
    categoryId: t.categoryId,
    amount: centsToDecimalString(t.amountCents).replace('.', ','),
    note: t.note ?? '',
    date: t.date,
  }
}

export default function TransactionForm({ categories, suggestions, editing, onSubmit, onCancelEdit }: Props) {
  const [values, setValues] = useState<TransactionFormValues>(() => (editing ? fromTransaction(editing) : blank()))
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const amountRef = useRef<HTMLInputElement>(null)
  const id = useId()

  // The parent sets `key` from the edit target, so the form remounts with fresh
  // state for each one. On mount in edit mode, bring the form into view.
  useEffect(() => {
    if (editing) {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      amountRef.current?.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const options = categoriesOfType(categories, values.type)
  // Keep an archived category selectable when editing a transaction that uses it.
  if (values.categoryId && !options.some((c) => c.id === values.categoryId)) {
    const current = categories.find((c) => c.id === values.categoryId)
    if (current) options.push(current)
  }

  function update(patch: Partial<TransactionFormValues>) {
    const next = { ...values, ...patch }
    setValues(next)
    // After the first submit attempt, re-check as the person types so errors clear.
    if (submitted) {
      const res = validateTransactionForm(next)
      setErrors(res.ok ? {} : res.errors)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitted(true)
    const res = validateTransactionForm(values)
    if (!res.ok) {
      setErrors(res.errors)
      const first = (['amount', 'categoryId', 'note', 'date'] as const).find((k) => res.errors[k])
      if (first) document.getElementById(`${id}-${first}`)?.focus()
      return
    }
    setBusy(true)
    try {
      await onSubmit(res.value)
      if (!editing) {
        // Keep the type (people often log several expenses in a row); the date goes back to today.
        setValues((v) => blank(v.type))
        setSubmitted(false)
        setErrors({})
        amountRef.current?.focus()
      }
    } finally {
      setBusy(false)
    }
  }

  const fieldProps = (name: keyof TransactionFormValues) => ({
    id: `${id}-${name}`,
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${id}-${name}-error` : undefined,
  })
  const errorText = (name: keyof TransactionFormValues) =>
    errors[name] ? (
      <p id={`${id}-${name}-error`} className="field-error">
        {errors[name]}
      </p>
    ) : null

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className={`card scroll-mt-4 space-y-4 ${editing ? 'ring-2 ring-blue-400' : ''}`}
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="card-title">
        {editing ? 'Edit transaction' : 'Add transaction'}
      </h2>

      <div role="group" aria-label="Transaction type" className="flex overflow-hidden rounded-lg border border-gray-600">
        {(['expense', 'income'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={values.type === t}
            onClick={() => values.type !== t && update({ type: t, categoryId: '' })}
            className={`flex-1 py-2 text-sm font-medium capitalize transition-colors ${
              values.type === t
                ? t === 'income'
                  ? 'bg-green-700 text-white'
                  : 'bg-red-700 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor={`${id}-amount`} className="field-label">
          Amount (R)
        </label>
        <input
          ref={amountRef}
          {...fieldProps('amount')}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={values.amount}
          onChange={(e) => update({ amount: e.target.value })}
          className="input text-lg tabular-nums"
        />
        {errorText('amount')}
      </div>

      <div>
        <label htmlFor={`${id}-categoryId`} className="field-label">
          Category
        </label>
        <select
          {...fieldProps('categoryId')}
          value={values.categoryId}
          onChange={(e) => update({ categoryId: e.target.value })}
          className="input"
        >
          <option value="">Select a category</option>
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon} {c.name}
            </option>
          ))}
        </select>
        {errorText('categoryId')}
      </div>

      <div>
        <label htmlFor={`${id}-note`} className="field-label">
          Description <span className="font-normal text-gray-400">(optional)</span>
        </label>
        <input
          {...fieldProps('note')}
          type="text"
          list={`${id}-suggestions`}
          autoComplete="off"
          value={values.note}
          onChange={(e) => update({ note: e.target.value })}
          className="input"
        />
        <datalist id={`${id}-suggestions`}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        {errorText('note')}
      </div>

      <div>
        <label htmlFor={`${id}-date`} className="field-label">
          Date
        </label>
        <input
          {...fieldProps('date')}
          type="date"
          value={values.date}
          onChange={(e) => update({ date: e.target.value })}
          className="input"
        />
        {errorText('date')}
      </div>

      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={busy}>
          {editing ? 'Save changes' : 'Add transaction'}
        </button>
        {editing && (
          <button type="button" className="btn-secondary" onClick={onCancelEdit}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

export function TransactionFormSkeleton() {
  return (
    <div className="card space-y-4" aria-hidden="true">
      <div className="skeleton h-5 w-36" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="skeleton h-10 w-full" />
      ))}
    </div>
  )
}

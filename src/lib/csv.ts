import { centsToDecimalString } from '@/domain/money'
import type { Category, Transaction } from '@/domain/types'

const HEADER = ['Date', 'Type', 'Category', 'Amount', 'Description']

/** Quotes a cell, and stops spreadsheet formula injection (cells starting with = + - @). */
export function csvCell(value: string): string {
  let v = value
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`
  return /[",\r\n']/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/**
 * RFC 4180 CSV with CRLF line endings and a BOM, so Excel opens it as UTF-8.
 * Amounts are positive decimals with a "." separator; the Type column carries the direction.
 */
export function transactionsToCsv(txs: Transaction[], categories: Category[]): string {
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const rows = txs.map((t) => [
    t.date,
    t.type,
    names.get(t.categoryId) ?? t.categoryId,
    centsToDecimalString(t.amountCents),
    t.note ?? '',
  ])
  return '﻿' + [HEADER, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

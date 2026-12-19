import { expect, type Page } from '@playwright/test'

export const money = (s: string) => new RegExp(s.replace(/ /g, '\\s').replace(/[+]/g, '\\+'))

export function localISO(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function addForm(page: Page) {
  return page.getByRole('form', { name: /add transaction|edit transaction/i })
}

export async function addTransaction(
  page: Page,
  t: { type?: 'expense' | 'income'; amount: string; categoryId: string; note?: string; date?: string },
) {
  const form = addForm(page)
  // The form keeps the last-used type, so always set it explicitly.
  await form.getByRole('button', { name: t.type ?? 'expense', exact: true }).click()
  await form.getByLabel('Amount (R)').fill(t.amount)
  await form.getByLabel('Category').selectOption(t.categoryId)
  if (t.note) await form.getByLabel(/Description/).fill(t.note)
  if (t.date) await form.getByLabel('Date').fill(t.date)
  await form.getByRole('button', { name: 'Add transaction' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Transaction added' })).toBeVisible()
}

export function list(page: Page) {
  return page.getByRole('list', { name: 'Transactions' })
}

export function card(page: Page, label: 'Income' | 'Expenses' | 'Balance') {
  return page.getByRole('region', { name: 'Summary' }).locator('div', { hasText: label }).first()
}

import { expect, test } from '@playwright/test'
import { addForm, addTransaction, card, list, localISO, money } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('period-label')).toBeVisible()
})

test('add a transaction updates the list and the cards', async ({ page }) => {
  await addTransaction(page, { type: 'income', amount: '25000', categoryId: 'cat_salary', note: 'December pay' })
  await addTransaction(page, { amount: '120,50', categoryId: 'cat_food', note: 'Groceries' })

  await expect(list(page).getByRole('listitem')).toHaveCount(2)
  await expect(card(page, 'Income')).toContainText(money('R 25 000,00'))
  await expect(card(page, 'Expenses')).toContainText(money('R 120,50'))
  await expect(card(page, 'Balance')).toContainText(money('R 24 879,50'))
})

test('shows inline validation errors', async ({ page }) => {
  const form = addForm(page)
  await form.getByRole('button', { name: 'Add transaction' }).click()
  await expect(form.getByText('Enter an amount')).toBeVisible()
  await expect(form.getByText('Choose a category')).toBeVisible()
  await expect(form.getByLabel('Amount (R)')).toBeFocused()

  await form.getByLabel('Amount (R)').fill('0')
  await expect(form.getByText(/more than R/)).toBeVisible()
})

test('the type toggle exposes aria-pressed', async ({ page }) => {
  const form = addForm(page)
  await expect(form.getByRole('button', { name: 'expense', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await form.getByRole('button', { name: 'income', exact: true }).click()
  await expect(form.getByRole('button', { name: 'income', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('edit a transaction by tapping it', async ({ page }) => {
  await addTransaction(page, { amount: '50', categoryId: 'cat_transport', note: 'Uber' })
  await list(page).getByRole('button', { name: /^Edit: Transport, Uber/ }).click()

  const form = page.getByRole('form', { name: 'Edit transaction' })
  await expect(form.getByLabel('Amount (R)')).toHaveValue('50,00')
  await form.getByLabel('Amount (R)').fill('75')
  await form.getByRole('button', { name: 'Save changes' }).click()

  await expect(page.getByRole('form', { name: 'Add transaction' })).toBeVisible()
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(list(page)).toContainText(money('R 75,00'))
})

test('delete with undo restores the transaction', async ({ page }) => {
  await addTransaction(page, { amount: '99', categoryId: 'cat_shopping', note: 'Shoes' })
  await list(page).getByRole('button', { name: /^Delete: Shopping, Shoes/ }).click()
  await expect(list(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(list(page)).toContainText('Shoes')

  // It is persisted, not just shown.
  await page.reload()
  await expect(list(page)).toContainText('Shoes')
})

test('delete without undo is permanent once the toast expires', async ({ page }) => {
  await addTransaction(page, { amount: '10', categoryId: 'cat_food', note: 'Coffee' })
  await list(page).getByRole('button', { name: /^Delete: Food, Coffee/ }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden({ timeout: 7000 })
  await page.reload()
  await expect(page.getByText('No transactions in this period yet.')).toBeVisible()
})

test('search, filter and sort the list', async ({ page }) => {
  await addTransaction(page, { amount: '300', categoryId: 'cat_food', note: 'Woolworths groceries' })
  await addTransaction(page, { amount: '45', categoryId: 'cat_transport', note: 'Taxi' })
  await addTransaction(page, { type: 'income', amount: '1000', categoryId: 'cat_freelance', note: 'Logo design' })

  await page.getByLabel('Search descriptions and categories').fill('taxi')
  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(page.getByTestId('list-count')).toHaveText('Showing 1 of 3')

  await page.getByLabel('Search descriptions and categories').fill('')
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByLabel('Type', { exact: true }).selectOption('expense')
  await expect(list(page).getByRole('listitem')).toHaveCount(2)

  await page.getByLabel('Sort by').selectOption('amount-desc')
  await expect(list(page).getByRole('listitem').first()).toContainText('Woolworths')
  await page.getByLabel('Sort by').selectOption('amount-asc')
  await expect(list(page).getByRole('listitem').first()).toContainText('Taxi')
})

test('month switcher scopes cards and list, with an all-time option', async ({ page }) => {
  const now = new Date()
  const lastMonth = localISO(new Date(now.getFullYear(), now.getMonth() - 1, 15))
  await addTransaction(page, { amount: '200', categoryId: 'cat_food', note: 'Old lunch', date: lastMonth })
  await addTransaction(page, { amount: '100', categoryId: 'cat_food', note: 'New lunch' })

  await expect(list(page).getByRole('listitem')).toHaveCount(1)
  await expect(card(page, 'Expenses')).toContainText(money('R 100,00'))

  await page.getByRole('button', { name: 'Previous month' }).click()
  await expect(list(page)).toContainText('Old lunch')
  await expect(card(page, 'Expenses')).toContainText(money('R 200,00'))

  await page.getByRole('button', { name: 'All time' }).click()
  await expect(page.getByRole('button', { name: 'All time' })).toHaveAttribute('aria-pressed', 'true')
  await expect(list(page).getByRole('listitem')).toHaveCount(2)
  await expect(card(page, 'Expenses')).toContainText(money('R 300,00'))
})

test('the chart has a data-table view', async ({ page }) => {
  await addTransaction(page, { amount: '80', categoryId: 'cat_food' })
  await page.getByRole('button', { name: 'table' }).click()
  const table = page.getByRole('table', { name: 'Spending by category' })
  await expect(table.getByRole('rowheader', { name: 'Food' })).toBeVisible()
  await expect(table).toContainText(money('R 80,00'))
})

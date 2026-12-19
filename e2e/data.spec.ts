import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { addTransaction, card, list, money } from './helpers'

test('v1 data is migrated on first load and nothing is lost', async ({ page }) => {
  const today = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  const d = `${today.getFullYear()}-${p(today.getMonth() + 1)}-${p(Math.min(today.getDate(), 28))}`
  const v1 = [
    { id: 'v1-a', type: 'expense', category: 'Food', amount: 85.5, description: 'Lunch', date: d },
    { id: 'v1-b', type: 'income', category: 'Salary', amount: 25000, description: '', date: d },
    { id: 'v1-c', type: 'expense', category: 'Pets', amount: 0.1 + 0.2, description: 'Treats', date: d },
  ]
  await page.addInitScript((json) => {
    if (!localStorage.getItem('ft_data')) localStorage.setItem('ft_transactions', json)
  }, JSON.stringify(v1))

  await page.goto('/')
  await expect(page.getByText(/All 3 of your transactions were carried over/)).toBeVisible()
  await expect(list(page).getByRole('listitem')).toHaveCount(3)
  await expect(card(page, 'Income')).toContainText(money('R 25 000,00'))
  await expect(card(page, 'Expenses')).toContainText(money('R 85,80'))

  const stored = await page.evaluate(() => ({
    v1: localStorage.getItem('ft_transactions'),
    v2: JSON.parse(localStorage.getItem('ft_data')!),
  }))
  expect(stored.v1).toBe(JSON.stringify(v1)) // the original is left untouched
  expect(stored.v2.version).toBe(2)
  expect(stored.v2.categories.some((c: { name: string }) => c.name === 'Pets')).toBe(true)

  // A second load does not migrate again.
  await page.reload()
  await expect(page.getByText(/carried over/)).toBeHidden()
  await expect(list(page).getByRole('listitem')).toHaveCount(3)
})

test('export CSV, back up JSON, then restore it', async ({ page }) => {
  await page.goto('/')
  await addTransaction(page, { amount: '120,50', categoryId: 'cat_food', note: 'Lunch, with team' })
  await addTransaction(page, { type: 'income', amount: '500', categoryId: 'cat_freelance', note: 'Gig' })

  // CSV
  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export CSV' }).click(),
  ])
  const csv = await readFile((await csvDownload.path())!, 'utf8')
  expect(csv).toContain('Date,Type,Category,Amount,Description')
  expect(csv).toContain('expense,Food,120.50,"Lunch, with team"')

  // JSON backup
  await expect(page.getByTestId('last-backup')).toHaveText('never')
  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download backup (JSON)' }).click(),
  ])
  const backupPath = (await jsonDownload.path())!
  await expect(page.getByTestId('last-backup')).not.toHaveText('never')

  // Delete everything, then restore.
  for (let i = 0; i < 2; i++) {
    await list(page).getByRole('button', { name: /^Delete:/ }).first().click()
  }
  await expect(page.getByText('No transactions in this period yet.')).toBeVisible()

  await page.getByTestId('restore-input').setInputFiles(backupPath)
  await expect(page.getByRole('alertdialog')).toContainText('The backup has 2 transactions')
  await page.getByRole('button', { name: 'Replace my data' }).click()

  await expect(list(page).getByRole('listitem')).toHaveCount(2)
  await expect(card(page, 'Balance')).toContainText(money('R 379,50'))
})

test('restore rejects an invalid file and changes nothing', async ({ page }) => {
  await page.goto('/')
  await addTransaction(page, { amount: '10', categoryId: 'cat_food', note: 'Keep me' })

  await page.getByTestId('restore-input').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 2, transactions: 'nope' })),
  })
  const alert = page.getByRole('alert').filter({ hasText: 'Restore failed' })
  await expect(alert).toBeVisible()
  await expect(alert).toContainText('Nothing was changed')
  await expect(list(page)).toContainText('Keep me')
})

test('reminds to back up after 30 days', async ({ page }) => {
  const old = new Date(Date.now() - 40 * 86_400_000).toISOString()
  await page.addInitScript((createdAt) => {
    localStorage.setItem(
      'ft_data',
      JSON.stringify({
        version: 2,
        transactions: [
          {
            id: 'x',
            type: 'expense',
            amountCents: 100,
            categoryId: 'cat_food',
            accountId: 'default',
            date: createdAt.slice(0, 10),
            createdAt,
            updatedAt: createdAt,
          },
        ],
        categories: [{ id: 'cat_food', name: 'Food', type: 'expense', color: '#ef4444', icon: '🍔', archived: false }],
        budgets: [],
        recurring: [],
        goals: [],
        settings: { currency: 'ZAR', locale: 'en-ZA', monthStartDay: 1, theme: 'dark' },
      }),
    )
  }, old)
  await page.goto('/')
  await expect(page.getByText(/haven't backed up in over 30 days/)).toBeVisible()
  await page.getByRole('button', { name: 'Later' }).click()
  await expect(page.getByText(/haven't backed up/)).toBeHidden()
})

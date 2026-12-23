import { type Locator, type Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  runSql,
  seedBatch,
  userId
} from '../helpers'

const panel = (page: Page, title: string): Locator =>
  page.locator('.MuiCard-root').filter({ hasText: title })

const seedDispatch = (name: string, dispatchedAt: string | null): void => {
  runSql(
    `INSERT INTO dispatch (vault, name, createdAt, createdBy, dispatchedAt, toName, toAddress)
     VALUES ('VAULT', ?, ?, ?, ?, 'E2E Recipient', (SELECT MIN(id) FROM address))`,
    name,
    dispatchedAt ?? new Date().toISOString(),
    userId('power'),
    dispatchedAt
  )
}

test('an overdue receipt stays on the welcome page, whatever is created later', async ({
  page
}) => {
  // older than any other test's dispatches, so it is listed first
  const overdue = `E2E/overdue/${Date.now()}`
  seedDispatch(overdue, '2020-01-02T09:00:00.000Z')
  const recent = `${overdue}/recent`
  seedDispatch(recent, new Date().toISOString())
  // none of these waits for a receipt, because they have not been sent
  const unsent = `${overdue}/unsent`
  for (let i = 0; i < 30; i++) seedDispatch(`${unsent}${i}`, null)

  await login(page, USERS.power.username)
  await expectWelcome(page)
  const receipts = panel(page, 'Pending Receipt Notes')
  const row = receipts
    .getByRole('row')
    .filter({ has: page.getByText(overdue, { exact: true }) })
  await expect(row).toBeVisible()
  await expect(row).toHaveCSS('background-color', 'rgb(255, 0, 0)')
  await expect(receipts.getByText(unsent)).toHaveCount(0)

  // the title opens the same dispatches in the full list
  await receipts.getByRole('link', { name: 'Pending Receipt Notes' }).click()
  await expect(page).toHaveURL(/#\/dispatch\?/)
  await expect(page.getByText(recent, { exact: true })).toBeVisible()
  await expect(page.getByText(unsent)).toHaveCount(0)
})

test('the welcome page says when there are more holders, and shows them all', async ({
  page
}) => {
  const { batchId, itemIds } = seedBatch(12)
  itemIds.forEach((itemId, i) => {
    const username = `e2e-holder-${batchId}-${i}`
    runSql(
      `INSERT INTO _users (name, hashed_password, username, is_superuser, createdAt, createdBy)
       VALUES (?, 'x', ?, 0, ?, ?)`,
      username,
      username,
      new Date().toISOString(),
      userId('power')
    )
    runSql(
      `UPDATE item SET loanedDate = ?, loanedTo =
         (SELECT id FROM _users WHERE username = ?) WHERE id = ?`,
      new Date().toISOString(),
      username,
      itemId
    )
  })
  await login(page, USERS.power.username)
  await expectWelcome(page)
  const loans = panel(page, 'Items on Loan')
  await expect(loans.getByText(/^Showing 10 of \d+$/)).toBeVisible()
  await expect(loans.locator('tbody tr')).toHaveCount(10)

  await loans.getByRole('button', { name: 'Show all' }).click()
  for (let i = 0; i < itemIds.length; i++) {
    await expect(
      loans.getByRole('cell', {
        name: `e2e-holder-${batchId}-${i}`,
        exact: true
      })
    ).toBeVisible()
  }
  await expect(loans.getByText(/^Showing/)).toHaveCount(0)
})

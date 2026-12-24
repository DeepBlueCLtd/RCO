import { test, expect, type Page } from '../fixtures'
import {
  USERS,
  login,
  errorMessage,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  userId,
  selectItems
} from '../helpers'

const loanedTo = (itemIds: number[]): Array<number | null> =>
  querySql<{ loanedTo: number | null }>(
    `SELECT loanedTo FROM item WHERE id IN (${itemIds.join(',')}) ORDER BY id`
  ).map((r) => r.loanedTo)

const openBatch = async (page: Page, batchId: number): Promise<void> => {
  await page.goto(`/#/batch/${batchId}/show`)
}

test('a power user loans items to a user, then returns them', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(2)
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await openBatch(page, batchId)

  await selectItems(page, itemNumbers)
  await page.getByRole('button', { name: 'Loan', exact: true }).click()
  const dialog = page.locator('.MuiModal-root')
  await expect(dialog).toContainText('Loan 2 items to')
  await dialog.getByLabel('Holder').fill(USERS.other.username)
  await page.getByRole('option', { name: USERS.other.username }).click()
  await dialog.getByRole('button', { name: 'Loan' }).click()

  await expect
    .poll(() => loanedTo(itemIds))
    .toEqual([userId('other'), userId('other')])

  await selectItems(page, itemNumbers)
  await page.getByRole('button', { name: 'Loan return' }).click()
  await expect(dialog).toContainText(
    `Return 2 items from: ${USERS.other.username}`
  )
  await dialog.getByRole('button', { name: 'Return' }).click()

  await expect.poll(() => loanedTo(itemIds)).toEqual([null, null])
})

test('an item that a colleague has just loaned cannot be taken', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(2)
  // to be offered a dispatch and a destruction
  const now = new Date().toISOString()
  runSql(
    `INSERT INTO dispatch (vault, name, createdAt, createdBy, toName, toAddress)
     VALUES ('VAULT', ?, ?, ?, 'E2E Recipient', (SELECT MIN(id) FROM address))`,
    `E2E/taken/${batchId}`,
    now,
    userId('power')
  )
  runSql(
    `INSERT INTO destruction (vault, name, createdAt, createdBy)
     VALUES ('VAULT', ?, ?, ?)`,
    `E2E/taken/${batchId}`,
    now,
    userId('power')
  )
  const loan = (holder: number | null): void => {
    runSql(
      'UPDATE item SET loanedTo = ?, loanedDate = ? WHERE id = ?',
      holder,
      holder === null ? null : now,
      itemIds[1]
    )
  }
  const items = (): unknown[] =>
    querySql(
      `SELECT loanedTo, dispatchJob, destruction FROM item
        WHERE batch = ? ORDER BY id`,
      batchId
    )
  const free = { loanedTo: null, dispatchJob: null, destruction: null }

  await login(page, USERS.power.username)
  await expectWelcome(page)
  const dialog = page.locator('.MuiModal-root')

  for (const action of ['Loan', 'Dispatch', 'Destroy']) {
    loan(null)
    await openBatch(page, batchId)
    await page.reload()
    await selectItems(page, itemNumbers)
    await page.getByRole('button', { name: action, exact: true }).click()
    if (action === 'Loan') {
      await dialog.getByLabel('Holder').fill(USERS.other.username)
      await page.getByRole('option', { name: USERS.other.username }).click()
    } else {
      await dialog.locator('.MuiSelect-select').click()
      await page.getByRole('option').first().click()
    }
    const confirm = dialog.getByRole('button', {
      name: action === 'Loan' ? 'Loan' : 'Add',
      exact: true
    })
    await expect(confirm).toBeEnabled()

    // a colleague loans one of them to somebody else
    loan(userId('user'))
    await confirm.click()
    await expect(errorMessage(page)).toHaveText(
      `Nothing was changed. Now on loan, or in a dispatch or destruction: V${itemNumbers[1]}`
    )
    await expect(dialog).toHaveCount(0)
    expect(items(), action).toEqual([
      free,
      { ...free, loanedTo: userId('user') }
    ])
  }
})

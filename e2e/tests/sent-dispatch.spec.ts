import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  runSql,
  seedBatch,
  seedDispatch
} from '../helpers'

// The items that a sent dispatch lists (issue 844)

const panel = (page: Page, title: string): ReturnType<Page['locator']> =>
  page.locator('fieldset').filter({
    has: page.locator('legend').getByText(title, { exact: true })
  })

const logSent = (itemId: number, dispatchId: number): void => {
  runSql(
    `INSERT INTO audit (user, resource, dataId, activityType, dateTime, label,
       activityDetail, securityRelated, subjectId, subjectResource)
     VALUES (1, 'item', ?, 'SENT', ?, 'SENT', 'Dispatch Sent', 0, ?, 'dispatch')`,
    itemId,
    new Date().toISOString(),
    dispatchId
  )
}

/** Its receipt is back, so it stays off other tests' lists of pending ones */
const receive = (dispatchId: number): void => {
  runSql(
    'UPDATE dispatch SET receiptReceived = ? WHERE id = ?',
    new Date().toISOString(),
    dispatchId
  )
}

/** Marks a dispatch and its items as sent, without the audit entries */
const markSent = (dispatchId: number, itemIds: number[]): void => {
  const now = new Date().toISOString()
  runSql('UPDATE dispatch SET dispatchedAt = ? WHERE id = ?', now, dispatchId)
  receive(dispatchId)
  runSql(
    `UPDATE item SET dispatchJob = ?, dispatchedDate = ?
     WHERE id IN (${itemIds.join(',')})`,
    dispatchId,
    now
  )
}

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

test('dispatching lists every item, and one that comes back stays', async ({
  page
}) => {
  test.slow()
  const { itemIds, itemNumbers, batchId } = seedBatch(30)
  const id = seedDispatch(`E2E-sent-${batchId}`)
  runSql(
    `UPDATE item SET dispatchJob = ? WHERE id IN (${itemIds.join(',')})`,
    id
  )
  runSql(
    'UPDATE dispatch SET reportPrintedAt = ? WHERE id = ?',
    new Date().toISOString(),
    id
  )
  await page.goto(`/#/dispatch/${id}/show`)
  await page
    .getByRole('group', { name: 'Dispatch', exact: true })
    .getByRole('button', { name: 'Dispatch', exact: true })
    .click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  const items = panel(page, 'Dispatched items')
  await expect(items.getByText(/^1-\d+ of 30$/)).toBeVisible()
  await expect(items.getByText('The audit log')).toHaveCount(0)

  receive(id)
  // return one, as Return does
  runSql(
    'UPDATE item SET dispatchJob = NULL, dispatchedDate = NULL WHERE id = ?',
    itemIds[29]
  )
  await page.reload()
  await expect(items.getByText(/^1-\d+ of 30$/)).toBeVisible()
  await expect(items.getByText(`V${itemNumbers[29]}`)).toBeVisible()
  await expect(items.getByText('The audit log')).toHaveCount(0)
})

test('an item that was never sent is not listed', async ({ page }) => {
  const { itemIds, itemNumbers, batchId } = seedBatch(3)
  const id = seedDispatch(`E2E-came-back-${batchId}`)
  markSent(id, [itemIds[0]])
  // the second came back
  logSent(itemIds[0], id)
  logSent(itemIds[1], id)
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(
    items.getByRole('row').filter({ hasText: itemNumbers[0] })
  ).toContainText('SENT')
  await expect(items.getByText(`V${itemNumbers[1]}`)).toBeVisible()
  await expect(items.getByText('1-2 of 2')).toBeVisible()
})

test('items that the audit log lacks are listed, with a note', async ({
  page
}) => {
  // as after a dispatch of more than 25 items before v1.0.2 (issue 1137)
  const { itemIds, batchId } = seedBatch(30)
  const id = seedDispatch(`E2E-partial-${batchId}`)
  markSent(id, itemIds)
  itemIds.slice(-25).forEach((itemId) => {
    logSent(itemId, id)
  })
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(items.getByText(/^1-\d+ of 30$/)).toBeVisible()
  await expect(
    items.getByText('lists only some of what was sent')
  ).toBeVisible()
})

test('a dispatch with no entries in the audit log says so', async ({
  page
}) => {
  const { itemIds, itemNumbers, batchId } = seedBatch(1)
  const id = seedDispatch(`E2E-old-${batchId}`)
  markSent(id, itemIds)
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(items.getByText('has no list of what was sent')).toBeVisible()
  await expect(items.getByText(`V${itemNumbers[0]}`)).toBeVisible()
})

test('the largest dispatch, of 1000 items, can be listed', async ({ page }) => {
  const { itemIds, batchId } = seedBatch(1000)
  const id = seedDispatch(`E2E-large-${batchId}`)
  markSent(id, itemIds)
  itemIds.forEach((itemId) => {
    logSent(itemId, id)
  })
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(items.getByText(/^1-\d+ of 1000$/)).toBeVisible()
  await expect(items.getByText('The audit log')).toHaveCount(0)
})

test('a failed read of the audit log is not taken for an empty one', async ({
  page
}) => {
  const { itemIds, batchId } = seedBatch(1)
  const id = seedDispatch(`E2E-error-${batchId}`)
  markSent(id, itemIds)
  await page.route(/tables\/audit\/rows.*SENT/, async (route) => {
    await route.fulfill({ status: 500, json: { message: 'failed' } })
  })
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(items.getByText('could not be read')).toBeVisible({
    timeout: 20_000
  })
})

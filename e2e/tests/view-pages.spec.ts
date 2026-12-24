import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  seedDispatch,
  selectItems
} from '../helpers'

// The view pages: what a record is linked to, and what its lists say

const panel = (page: Page, title: string): ReturnType<Page['locator']> =>
  page.locator('fieldset').filter({
    has: page.locator('legend').getByText(title, { exact: true })
  })

const send = (itemId: number, dispatchId: number): void => {
  runSql(
    `INSERT INTO audit (user, resource, dataId, activityType, dateTime, label,
       activityDetail, securityRelated, subjectId, subjectResource)
     VALUES (1, 'item', ?, 'SENT', ?, 'SENT', 'Dispatch Sent', 0, ?, 'dispatch')`,
    itemId,
    new Date().toISOString(),
    dispatchId
  )
}

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

test('a sent dispatch lists what was sent, even what came back', async ({
  page
}) => {
  const { itemIds, itemNumbers, batchId } = seedBatch(3)
  const now = new Date().toISOString()
  const id = seedDispatch(`E2E-sent-${batchId}`)
  runSql('UPDATE dispatch SET dispatchedAt = ? WHERE id = ?', now, id)
  // the first is still away, the second came back, the third never went
  send(itemIds[0], id)
  send(itemIds[1], id)
  runSql(
    'UPDATE item SET dispatchJob = ?, dispatchedDate = ? WHERE id = ?',
    id,
    now,
    itemIds[0]
  )
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(
    items.getByRole('row').filter({ hasText: itemNumbers[0] })
  ).toContainText('SENT')
  await expect(items.getByText(`V${itemNumbers[1]}`)).toBeVisible()
  await expect(items.getByText('1-2 of 2')).toBeVisible()
  await expect(items.getByText('has no list')).toHaveCount(0)
})

test('a sent dispatch that the audit log has no items for says so', async ({
  page
}) => {
  const { itemIds, itemNumbers, batchId } = seedBatch(1)
  const now = new Date().toISOString()
  const id = seedDispatch(`E2E-old-${batchId}`)
  runSql('UPDATE dispatch SET dispatchedAt = ? WHERE id = ?', now, id)
  runSql(
    'UPDATE item SET dispatchJob = ?, dispatchedDate = ? WHERE id = ?',
    id,
    now,
    itemIds[0]
  )
  await page.goto(`/#/dispatch/${id}/show`)
  const items = panel(page, 'Dispatched items')
  await expect(items.getByText('has no list of what was sent')).toBeVisible()
  await expect(items.getByText(`V${itemNumbers[0]}`)).toBeVisible()
})

test('an item links to its batch, projekt, platform and shelf', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(1)
  const [{ id: project, name: projectName }] = querySql<Project>(
    'SELECT id, name FROM project ORDER BY id LIMIT 1'
  )
  const [{ id: platform, name: platformName }] = querySql<Platform>(
    'SELECT id, name FROM platform ORDER BY id LIMIT 1'
  )
  const [{ id: shelf, name: shelfName }] = querySql<VaultLocation>(
    'SELECT id, name FROM vaultLocation ORDER BY id LIMIT 1'
  )
  runSql(
    'UPDATE batch SET project = ?, platform = ? WHERE id = ?',
    project,
    platform,
    batchId
  )
  runSql('UPDATE item SET vaultLocation = ? WHERE id = ?', shelf, itemIds[0])
  const itemUrl = `/#/richItem/${itemIds[0]}/show`
  const follow = async (name: string): Promise<void> => {
    await page.goto(itemUrl)
    await panel(page, 'Item').getByRole('link', { name, exact: true }).click()
  }

  await page.goto(itemUrl)
  await expect(page).toHaveTitle(new RegExp(`Item V${itemNumbers[0]} - VAL`))

  await follow(`VE2E-${batchId}`)
  await expect(page).toHaveURL(new RegExp(`/batch/${batchId}/show`))
  await expect(page).toHaveTitle(new RegExp(`Batch VE2E-${batchId} - VAL`))

  // the projekt lists its batches, the newest first
  await follow(projectName)
  await panel(page, 'Batches').getByText(`VE2E-${batchId}`).click()
  await expect(page).toHaveURL(new RegExp(`/batch/${batchId}/show`))

  // the shelf and the platform list their live items
  for (const name of [shelfName, platformName]) {
    await follow(name)
    const items = panel(page, 'Live items')
    await items.getByPlaceholder('Search').fill(`E2E-${batchId}/`)
    await expect(items.getByText(`V${itemNumbers[0]}`)).toBeVisible()
  }
})

test('users who can only read see no link to the platform', async ({
  page
}) => {
  const { batchId } = seedBatch(1)
  const [{ id: platform, name }] = querySql<Platform>(
    'SELECT id, name FROM platform ORDER BY id LIMIT 1'
  )
  runSql('UPDATE batch SET platform = ? WHERE id = ?', platform, batchId)
  await page.context().clearCookies()
  await page.evaluate(() => {
    sessionStorage.clear()
    localStorage.clear()
  })
  await login(page, USERS.default.username)
  await expectWelcome(page)
  await page.goto(`/#/batch/${batchId}/show/1`)
  await expect(
    page.getByRole('row', { name: `Platform ${name}`, exact: true })
  ).toBeVisible()
  await expect(page.getByRole('link', { name, exact: true })).toHaveCount(0)
})

test('a grey button says why it is grey', async ({ page }) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(1)
  runSql('UPDATE item SET loanedTo = 1 WHERE id = ?', itemIds[0])
  await page.goto(`/#/batch/${batchId}/show`)
  const dispatch = page.getByRole('button', { name: 'Dispatch', exact: true })
  const reason = async (text: string): Promise<void> => {
    await page.mouse.move(0, 0)
    await dispatch.locator('..').hover()
    await expect(page.getByRole('tooltip')).toHaveText(text)
  }
  await expect(dispatch).toBeDisabled()
  await reason('Tick some items first')
  await selectItems(page, itemNumbers)
  await expect(dispatch).toBeDisabled()
  await reason('A ticked item is on loan')
})

test('a history names its record, and lists have headings', async ({
  page
}) => {
  const { itemIds, itemNumbers } = seedBatch(1)
  await page.goto(`/#/richItem/${itemIds[0]}/show`)
  await expect(page.getByText('No history yet.')).toBeVisible()
  await page.getByRole('button', { name: 'History' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    `History of item V${itemNumbers[0]}`
  )
  for (const [path, heading] of [
    ['richItem', 'Live Items'],
    ['batch', 'Batches'],
    ['dispatch', 'Dispatches'],
    ['_users', 'Users']
  ]) {
    await page.goto(`/#/${path}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page).toHaveTitle(new RegExp(`${heading} - VAL`))
  }
})

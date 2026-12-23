import { type Locator, type Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  userId
} from '../helpers'

const dateFilter = (page: Page, source: string): Locator =>
  page.locator(`.filter-field[data-source="${source}"]`)

const addDateFilter = async (
  page: Page,
  source: string,
  option: string
): Promise<void> => {
  await page.getByRole('button', { name: 'Add filter' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Created At' }).click()
  await dateFilter(page, source).getByRole('combobox').click()
  await page.getByRole('option', { name: option }).click()
}

const total = async (page: Page): Promise<number> => {
  const text = await page
    .locator('.MuiTablePagination-displayedRows')
    .innerText()
  return Number(/of (\d+)/.exec(text)?.[1])
}

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

test('removing Created At from the audit log shows every entry again', async ({
  page
}) => {
  await page.goto('/#/audit')
  const { n: old } = querySql<{ n: number }>(
    "SELECT count(*) n FROM audit WHERE dateTime < '2024'"
  )[0]
  expect(old).toBeGreaterThan(0)
  await expect.poll(async () => await total(page)).toBeGreaterThanOrEqual(old)

  await addDateFilter(page, 'dateTime', 'Today')
  await expect.poll(async () => await total(page)).toBeLessThan(old)
  await dateFilter(page, 'dateTime')
    .getByRole('button', { name: 'Remove this filter' })
    .click()
  await expect.poll(async () => await total(page)).toBeGreaterThanOrEqual(old)
})

test('adding another filter to the audit log keeps the After date', async ({
  page
}) => {
  await page.goto('/#/audit')
  await page.getByLabel('After').fill('2024-01-01T00:00')
  await expect(page).toHaveURL(/2024-01-01/)
  await page.getByRole('button', { name: 'Add filter' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Security Related' }).click()
  await expect(page).toHaveURL(/securityRelated/)
  await expect(page).toHaveURL(/2024-01-01/)
})

for (const option of ['Today', 'Past week', 'Past month', 'Past year']) {
  test(`Created At still says ${option} after the page is reloaded`, async ({
    page
  }) => {
    await page.goto('/#/project')
    await addDateFilter(page, 'createdAt', option)
    await expect(page).toHaveURL(/createdAt_gte/)
    await page.reload()
    await expect(
      dateFilter(page, 'createdAt').getByRole('combobox')
    ).toHaveText(option)
  })
}

test('a remembered Today filter means today, not the day it was chosen', async ({
  page
}) => {
  const filter = {
    createdAt_gte: '2024-03-05T00:00:00.000Z',
    createdAt_lte: '2024-03-05T23:59:59.999Z'
  }
  const params = new URLSearchParams({
    displayedFilters: JSON.stringify({ createdAt: true }),
    filter: JSON.stringify(filter)
  })
  await page.goto(`/#/project?${params.toString()}`)
  await expect(dateFilter(page, 'createdAt').getByRole('combobox')).toHaveText(
    'Today'
  )
  await expect(page).toHaveURL(
    new RegExp(`createdAt_gte[^&]*${new Date().getFullYear()}`)
  )
})

test('the audit log can be filtered to addresses', async ({ page }) => {
  const [address] = querySql<{ id: number; fullAddress: string }>(
    'SELECT id, fullAddress FROM address LIMIT 1'
  )
  runSql(
    `INSERT INTO audit (user, resource, dataId, activityType, dateTime, label)
     VALUES (?, 'address', ?, 'EDIT', ?, 'EDIT')`,
    userId('power'),
    address.id,
    new Date().toISOString()
  )
  await page.goto('/#/audit')
  await page.getByRole('button', { name: 'Add filter' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Resource' }).click()
  await page.getByRole('combobox', { name: 'Resource' }).click()
  await page.getByRole('option', { name: 'Address' }).click()
  await expect(
    page.getByRole('row').filter({ hasText: address.fullAddress }).first()
  ).toBeVisible()
})

test('a muster list says when it does not have every item', async ({
  page
}) => {
  test.slow()
  const { itemIds } = seedBatch(1)
  const name = `E2E-many-${itemIds[0]}`
  runSql(
    `INSERT INTO _users (name, username, hashed_password, is_superuser,
       departedDate, createdAt, createdBy, lockoutAttempts)
     SELECT ?, ?, hashed_password, 0, departedDate, createdAt, 1, 0
     FROM _users WHERE id = ?`,
    name,
    name,
    userId('user')
  )
  const holder = querySql<{ id: number }>(
    'SELECT id FROM _users WHERE username = ?',
    name
  )[0].id
  runSql(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1001)
     INSERT INTO item (itemNumber, batch, createdAt, createdBy, mediaType,
       protectiveMarking, protectionString, loanedTo, loanedDate)
     SELECT itemNumber || '-' || n.i, batch, createdAt, createdBy, mediaType,
       protectiveMarking, protectionString, ?, createdAt
     FROM item, n WHERE item.id = ?`,
    holder,
    itemIds[0]
  )

  await page.addInitScript(() => {
    window.print = () => undefined
  })
  await page.reload()
  await page.goto('/#/_users')
  await page.getByPlaceholder('Search').fill(name)
  const row = page.getByRole('row').filter({ hasText: name })
  await row.first().getByRole('checkbox').check()
  await page.getByRole('button', { name: 'User Muster List' }).click()
  await expect(
    page.getByText('It has only the first 1,000 of 1,001 items')
  ).toBeVisible({ timeout: 60000 })
})

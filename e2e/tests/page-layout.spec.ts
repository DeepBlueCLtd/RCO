import type { Locator, Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  seedDestruction,
  seedDispatch,
  selectItems,
  userId
} from '../helpers'

// Pages with many items: what is needed to work on them stays on the screen

const COUNT = 35
const inView = async (locator: Locator): Promise<void> => {
  await expect(locator).toBeInViewport({ ratio: 1 })
}
const button = (page: Page, name: string): Locator =>
  page.getByRole('button', { name, exact: true })
const expectNoSidewaysScroll = async (page: Page): Promise<void> => {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    )
    .toBe(0)
}
const setItems = (batchId: number, column: string, value: number): void => {
  runSql(`UPDATE item SET ${column} = ? WHERE batch = ?`, value, batchId)
}

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

for (const { name, action, finish, seed } of [
  {
    name: 'dispatch',
    action: 'Remove',
    finish: ['Print Receipt', 'Dispatch'],
    seed: (batchId: number) => {
      const id = seedDispatch(`E2E-layout-${batchId}`)
      setItems(batchId, 'dispatchJob', id)
      return `/#/dispatch/${id}/show`
    }
  },
  {
    name: 'destruction',
    action: 'Remove',
    finish: ['Destruction Certificate', 'Destroy'],
    seed: (batchId: number) => {
      const id = seedDestruction(`E2E-layout-${batchId}`)
      setItems(batchId, 'destruction', id)
      return `/#/destruction/${id}/show`
    }
  },
  {
    name: 'user',
    action: 'Loan return',
    finish: [],
    seed: (batchId: number) => {
      // a user of its own: other tests lend items at the same time
      const name = `E2E-layout-${batchId}`
      runSql(
        `INSERT INTO _users (name, username, hashed_password, is_superuser,
           departedDate, createdAt, createdBy, lockoutAttempts)
         SELECT ?, ?, hashed_password, 0, departedDate, createdAt, 1, 0
         FROM _users WHERE id = ?`,
        name,
        name,
        userId('user')
      )
      const [{ id }] = querySql<{ id: number }>(
        'SELECT id FROM _users WHERE username = ?',
        name
      )
      setItems(batchId, 'loanedTo', id)
      return `/#/_users/${id}/show`
    }
  },
  {
    name: 'batch',
    action: 'Loan',
    finish: [],
    seed: (batchId: number) => `/#/batch/${batchId}/show`
  }
]) {
  test(`the ${name} page keeps its headers and buttons in view`, async ({
    page
  }) => {
    const { batchId, itemNumbers } = seedBatch(COUNT)
    const url = seed(batchId)
    for (const size of [
      { width: 1560, height: 784 },
      { width: 1280, height: 720 }
    ]) {
      await page.setViewportSize(size)
      await page.goto('/#/')
      await page.goto(url)
      // the last row, and its number is not part of another one
      const last = [itemNumbers[COUNT - 1]]
      await expect(
        page.getByRole('row').filter({ hasText: last[0] })
      ).toBeVisible()
      for (const label of finish) await inView(button(page, label))
      await selectItems(page, last)
      await inView(button(page, action))
      await inView(page.getByRole('columnheader', { name: 'Reference' }))
      for (const label of finish) await inView(button(page, label))
      await expectNoSidewaysScroll(page)
    }
  })
}

test('the muster list button stays in view on the list of users', async ({
  page
}) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await page.goto('/#/_users')
  const muster = button(page, 'User Muster List')
  await expect(muster).toBeDisabled()
  await page.getByRole('row').last().getByRole('checkbox').check()
  await inView(muster)
  await expect(muster).toBeEnabled()
})

test('an empty dispatch says how to add items', async ({ page }) => {
  await page.goto(`/#/dispatch/${seedDispatch(`E2E-empty-${Date.now()}`)}/show`)
  await expect(page.getByText('no items in this dispatch')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create' })).toHaveCount(0)
})

test('with several open dispatches, staff must choose one', async ({
  page
}) => {
  const { batchId, itemNumbers } = seedBatch(1)
  seedDispatch(`E2E-choose-1-${batchId}`)
  seedDispatch(`E2E-choose-2-${batchId}`)
  await page.goto(`/#/batch/${batchId}/show`)
  await selectItems(page, itemNumbers)
  await button(page, 'Dispatch').click()
  const dialog = page.locator('.MuiModal-root')
  await expect(dialog).toContainText('Add 1 item to a dispatch')
  const add = dialog.getByRole('button', { name: 'Add' })
  await expect(add).toBeDisabled()
  await dialog.locator('.MuiSelect-select').click()
  await page.getByRole('option').first().click()
  await expect(add).toBeEnabled()
})

test('the report on Live Items leaves out items that have been destroyed', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(2)
  runSql(
    'UPDATE item SET destruction = ?, destructionDate = ? WHERE id = ?',
    seedDestruction(`E2E-report-${batchId}`),
    new Date().toISOString(),
    itemIds[0]
  )
  await page.goto('/#/richItem')
  await page.getByPlaceholder('Search').fill(`E2E-${batchId}/`)
  await expect(page.getByText('1-1 of 1')).toBeVisible()
  await button(page, 'Asset Report').click()
  const report = page.locator('.printable')
  await expect(report).toContainText(`V${itemNumbers[1]}`)
  await expect(report).not.toContainText(itemNumbers[0])
})

for (const { name, url } of [
  { name: 'Live Items', url: '/#/richItem' },
  { name: 'All Items', url: '/#/allItems' }
]) {
  test(`${name} keeps the search and filters in view`, async ({ page }) => {
    const { batchId, itemNumbers } = seedBatch(COUNT)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto(url)
    const search = page.getByPlaceholder('Search')
    const lastRow = page.locator('tbody .RaDatagrid-row').last()
    const reference = page.getByRole('columnheader', { name: 'Reference' })
    const scrollY = async (): Promise<number> =>
      await page.evaluate(() => window.scrollY)
    const bottomOf = async (locator: Locator): Promise<number> => {
      const box = await locator.boundingBox()
      return (box?.y ?? 0) + (box?.height ?? 0)
    }

    await search.fill(`E2E-${batchId}/`)
    await expect(page.getByText(`1-${COUNT} of ${COUNT}`)).toBeVisible()
    await lastRow.scrollIntoViewIfNeeded()
    await expect.poll(scrollY).toBeGreaterThan(0)
    await inView(search)
    await inView(button(page, 'Add filter'))
    await inView(reference)
    // in order down the page, not on top of each other
    const searchBottom = await bottomOf(search)
    const loan = button(page, 'Loan')
    expect(await bottomOf(loan)).toBeGreaterThan(searchBottom)
    expect(await bottomOf(reference)).toBeGreaterThan(await bottomOf(loan))

    // a new filter is shown, though it may be on a line that would be hidden
    const addFilter = async (key: string): Promise<void> => {
      await button(page, 'Add filter').click()
      await page.locator(`[role="menu"] [data-key="${key}"]`).click()
      await page.keyboard.press('Escape')
    }
    await addFilter('date_range')
    await expect.poll(scrollY).toBe(0)
    await addFilter('remarks__contains')
    const remarks = page.getByRole('textbox', { name: 'Remarks' })
    await inView(remarks)

    // only the first line of filters stays, and the table covers the others
    await lastRow.scrollIntoViewIfNeeded()
    await expect.poll(scrollY).toBeGreaterThan(0)
    await inView(search)
    await inView(reference)
    await expect(remarks).not.toBeInViewport()
    // until one of them is reached with the keyboard
    await search.focus()
    await remarks.focus()
    await expect.poll(scrollY).toBe(0)
    await inView(remarks)

    // changing the search goes back to the top of the results
    await lastRow.scrollIntoViewIfNeeded()
    await expect.poll(scrollY).toBeGreaterThan(0)
    await search.fill(`E2E-${batchId}/1`)
    await expect.poll(scrollY).toBe(0)
    await expect(
      page.getByRole('row').filter({ hasText: itemNumbers[0] }).first()
    ).toBeVisible()
  })
}

import { test, expect, type Page } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  userId
} from '../helpers'

// Item list filters return the right items (#1162). Each test seeds its own
// batch and searches for its number as well, so the counts are exact while
// other tests add items to the same database.

const COUNT = 5

const total = (page: Page): ReturnType<Page['locator']> =>
  page.locator('.MuiTablePagination-displayedRows')

const expectCount = async (page: Page, count: number): Promise<void> => {
  await expect(total(page)).toHaveText(`1-${count} of ${count}`)
}

const input = (page: Page, source: string): ReturnType<Page['locator']> =>
  page.locator(`.filter-field[data-source="${source}"] input`)

const openItems = async (page: Page, list = 'richItem'): Promise<void> => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await page.goto(`/#/${list}`)
  await expect(page.locator('tbody .RaDatagrid-row').first()).toBeVisible()
}

const search = async (page: Page, text: string): Promise<void> => {
  await page.getByPlaceholder('Search').fill(text)
}

const addFilter = async (page: Page, label: string): Promise<void> => {
  await page.getByRole('button', { name: /add filter/i }).click()
  await page.getByRole('menu').getByText(label, { exact: true }).click()
}

/** Seed a batch and show only its items; `prefix` starts their numbers. */
const showSeeded = async (
  page: Page,
  list?: string,
  count = COUNT
): Promise<ReturnType<typeof seedBatch> & { prefix: string }> => {
  const seeded = seedBatch(count)
  const prefix = `E2E-${seeded.batchId}/`
  await openItems(page, list)
  await search(page, prefix)
  await expectCount(page, count)
  return { ...seeded, prefix }
}

const setItem = (id: number, column: string, value: unknown): void => {
  runSql(`UPDATE item SET ${column} = ? WHERE id = ?`, value, id)
}

test.describe('search', () => {
  test('finds a phrase in the remarks', async ({ page }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(3)
    const phrase = `blue folder ${batchId}`
    setItem(itemIds[1], 'remarks', `In the ${phrase}, top shelf`)
    await openItems(page)
    await search(page, phrase)
    await expectCount(page, 1)
    await expect(page.locator('tbody .RaDatagrid-row')).toContainText(
      itemNumbers[1]
    )
  })

  test('finds a reference typed as the list shows it', async ({ page }) => {
    const { batchId, itemIds } = seedBatch(1)
    const itemNumber = `9${batchId}/2022/1`
    setItem(itemIds[0], 'itemNumber', itemNumber)
    await openItems(page)
    await search(page, `V${itemNumber}`)
    await expectCount(page, 1)
    await expect(page.locator('tbody .RaDatagrid-row')).toContainText(
      `V${itemNumber}`
    )
  })

  test('shows no items when nothing matches', async ({ page }) => {
    await openItems(page)
    await search(page, 'E2E-no-such-item')
    await expect(page.locator('tbody .RaDatagrid-row')).toHaveCount(0)
  })
})

test.describe('text filters', () => {
  test('Remarks matches part of the text, commas included', async ({
    page
  }) => {
    const { itemIds } = await showSeeded(page)
    setItem(itemIds[0], 'remarks', 'one red, two green')
    setItem(itemIds[1], 'remarks', 'two green')

    await addFilter(page, 'Remarks')
    await input(page, 'remarks__contains').fill('two')
    await expectCount(page, 2)
    await input(page, 'remarks__contains').fill('red, two')
    await expectCount(page, 1)
  })

  test('Reference matches part of the reference', async ({ page }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(COUNT)
    await openItems(page)
    await addFilter(page, 'Reference')
    await input(page, 'itemNumber__contains').fill(`-${batchId}/`)
    await expectCount(page, COUNT)
    await input(page, 'itemNumber__contains').fill(itemNumbers[2])
    await expectCount(page, 1)

    // typed as the list shows it, with the letter of the vault
    const itemNumber = `9${batchId}/2022/1`
    setItem(itemIds[0], 'itemNumber', itemNumber)
    await input(page, 'itemNumber__contains').fill(`V${itemNumber}`)
    await expect(page.locator('tbody .RaDatagrid-row')).toContainText(
      `V${itemNumber}`
    )
  })
})

// a filter that picks one row of another table: two of the seeded items (or
// their batch) are moved to a value the others don't have
const references = [
  { label: 'Media type', column: 'mediaType', table: 'mediaType' },
  { label: 'Vault location', column: 'vaultLocation', table: 'vaultLocation' },
  {
    label: 'Protective marking',
    column: 'protectiveMarking',
    table: 'protectiveMarking'
  }
]

for (const { label, column, table } of references) {
  test(`${label} shows only its items`, async ({ page }) => {
    const { itemIds } = await showSeeded(page)
    const [other] = querySql<{ id: number; name: string }>(
      `SELECT id, name FROM ${table}
       WHERE id != (SELECT ${column} FROM item WHERE id = ?)
       ORDER BY name LIMIT 1`,
      itemIds[0]
    )
    setItem(itemIds[0], column, other.id)
    setItem(itemIds[1], column, other.id)

    await addFilter(page, label)
    await input(page, column).fill(other.name)
    await page.getByRole('option', { name: other.name, exact: true }).click()
    await expectCount(page, 2)
  })
}

const loanedToOther = (itemIds: number[]): void => {
  itemIds.forEach((id) => {
    setItem(id, 'loanedTo', userId('other'))
  })
}

test('Loaned to shows only that user\u2019s items', async ({ page }) => {
  const { itemIds } = await showSeeded(page)
  loanedToOther(itemIds.slice(0, 2))
  setItem(itemIds[2], 'loanedTo', userId('user'))

  await addFilter(page, 'Loaned to')
  await input(page, 'loanedTo').fill(USERS.other.username)
  await page.getByRole('option', { name: USERS.other.username }).click()
  await expectCount(page, 2)
})

for (const list of ['richItem', 'allItems']) {
  test(`${list}: On loan shows every loaned item`, async ({ page }) => {
    // more than one page of react-admin's default 25
    const { itemIds } = await showSeeded(page, list, 32)
    loanedToOther(itemIds.slice(0, 30))
    await addFilter(page, 'On loan')
    await expectCount(page, 30)
  })
}

test('Created By Me shows only my items', async ({ page }) => {
  const { itemIds } = await showSeeded(page)
  setItem(itemIds[0], 'createdBy', userId('other'))
  await addFilter(page, 'Created By Me')
  await expectCount(page, COUNT - 1)
})

test('Created At: Today leaves out older items', async ({ page }) => {
  const { itemIds } = await showSeeded(page)
  setItem(itemIds[0], 'createdAt', '2020-01-01T10:00:00.000Z')
  await addFilter(page, 'Created At')
  await page
    .locator('.filter-field[data-source="createdAt"] [role="combobox"]')
    .click()
  await page.getByRole('option', { name: 'Today' }).click()
  await expectCount(page, COUNT - 1)
})

test('Date Range shows items that overlap it', async ({ page }) => {
  const { itemIds } = await showSeeded(page)
  const dates = [
    ['2001-01-01', '2001-02-01'], // before
    ['2001-02-01', '2001-04-01'], // overlaps the start
    ['2001-04-01', '2001-05-01'], // inside
    ['2001-05-01', '2001-08-01'], // overlaps the end
    ['2001-08-01', '2001-09-01'] // after
  ]
  dates.forEach(([start, end], i) => {
    setItem(itemIds[i], 'startDate', `${start}T12:00:00.000Z`)
    setItem(itemIds[i], 'endDate', `${end}T12:00:00.000Z`)
  })

  await addFilter(page, 'Date Range')
  await input(page, 'date_range').nth(0).fill('2001-03-01T00:00')
  await expectCount(page, 4)
  await input(page, 'date_range').nth(1).fill('2001-06-01T00:00')
  await expectCount(page, 3)
})

test('All Items: Destroyed shows only destroyed items', async ({ page }) => {
  const { itemIds } = await showSeeded(page, 'allItems')
  setItem(itemIds[0], 'destructionDate', '2024-01-01T10:00:00.000Z')
  setItem(itemIds[1], 'destructionDate', '2024-01-01T10:00:00.000Z')
  await addFilter(page, 'Destroyed')
  await expectCount(page, 2)
})

test('filters combine, and removing one widens the list again', async ({
  page
}) => {
  const { itemIds } = await showSeeded(page)
  loanedToOther(itemIds.slice(0, 3))
  setItem(itemIds[0], 'remarks', 'urgent')
  setItem(itemIds[4], 'remarks', 'urgent')

  await addFilter(page, 'On loan')
  await expectCount(page, 3)
  await addFilter(page, 'Remarks')
  await input(page, 'remarks__contains').fill('urgent')
  await expectCount(page, 1)

  await addFilter(page, 'On loan') // ticked in the menu: picking it removes it
  await expectCount(page, 2)
})

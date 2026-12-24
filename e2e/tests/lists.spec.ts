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

// List behaviour that changed defaults in react-admin 5 (#1200).

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

test('typing in a list search sends one request', async ({ page }) => {
  await page.goto('/#/richItem')
  const search = page.getByPlaceholder('Search')
  await expect(search).toBeVisible()

  const searches: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'GET' && req.url().includes('_search=')) {
      searches.push(req.url())
    }
  })
  await search.type('E2E-none', { delay: 50 })
  await expect.poll(() => searches.length).toBe(1)
  await page.waitForTimeout(1000)
  expect(searches).toHaveLength(1)
  expect(searches[0]).toContain('_search=E2E-none')
})

test('audit rows do not navigate', async ({ page }) => {
  await page.goto('/#/audit')
  const cell = page.locator('tbody .RaDatagrid-row td').nth(2)
  await expect(cell).toBeVisible()
  const url = page.url()
  await cell.click()
  await page.waitForTimeout(500)
  expect(page.url()).toBe(url)
})

test('item history rows do not navigate', async ({ page }) => {
  const { itemIds } = seedBatch(1)
  runSql(
    `INSERT INTO audit (user, resource, dataId, activityType, dateTime, label)
     VALUES (?, 'item', ?, 1, ?, 'e2e history row')`,
    userId('power'),
    itemIds[0],
    new Date().toISOString()
  )
  await page.goto(`/#/richItem/${itemIds[0]}/show`)
  const row = page.locator('tbody .RaDatagrid-row').first()
  await expect(row).toBeVisible()
  const url = page.url()
  await row.locator('td').nth(1).click()
  await page.waitForTimeout(500)
  expect(page.url()).toBe(url)
})

test('selection does not carry between item lists', async ({ page }) => {
  const { batchId, itemNumbers } = seedBatch(1)
  const bulkToolbar = page.locator('[data-test="bulk-actions-toolbar"]')

  await page.goto(`/#/batch/${batchId}/show`)
  const row = page.getByRole('row').filter({ hasText: itemNumbers[0] })
  await row.getByRole('checkbox').check()
  await expect(bulkToolbar).toContainText('1 item selected')

  await page.goto('/#/richItem')
  await expect(page.locator('tbody .RaDatagrid-row').first()).toBeVisible()
  await expect(bulkToolbar).not.toContainText('1 item selected')
  await expect(
    page.locator('.RaDatagrid-row input[type="checkbox"]:checked')
  ).toHaveCount(0)
})

// #994: linked columns sorted by the stored id, not the name shown
for (const { list, field, table } of [
  { list: 'batch', field: 'platform', table: 'platform' },
  { list: 'batch', field: 'project', table: 'project' },
  { list: 'audit', field: 'user', table: '_users' }
]) {
  test(`${list} list sorts ${field} by name`, async ({ page }) => {
    await page.goto(`/#/${list}`)
    const cells = page.locator(`tbody td.column-${field}`)
    await expect(cells.first()).toBeVisible()
    const header = page.locator(`th.column-${field} .MuiTableSortLabel-root`)

    for (const direction of ['ASC', 'DESC']) {
      const sorted = page.waitForResponse((res) =>
        res
          .url()
          .includes(`_ordering=${direction === 'DESC' ? '-' : ''}${field}.name`)
      )
      await header.click()
      const { data } = await (await sorted).json()
      expect(data.length).toBeGreaterThan(1)
      const names = querySql<{ name: string }>(
        `SELECT r.name FROM ${list} t LEFT JOIN ${table} r
         ON r.id = t.${field} ORDER BY r.name ${direction} LIMIT 25`
      ).map(({ name }) => name ?? '')
      await expect(cells).toHaveText(names)
    }
  })
}

for (const list of ['richItem', 'allItems']) {
  test(`${list}: a filter can be added before any search`, async ({ page }) => {
    await page.goto(`/#/${list}`)
    await expect(page.locator('tbody .RaDatagrid-row').first()).toBeVisible()

    await page.getByRole('button', { name: /add filter/i }).click()
    await page.getByRole('menu').getByText('Remarks', { exact: true }).click()
    await expect(
      page.locator('.filter-field[data-source="remarks__contains"]')
    ).toBeVisible()
  })

  test(`${list}: the first click on a column header sorts`, async ({
    page
  }) => {
    await page.goto(`/#/${list}`)
    await expect(page.locator('tbody .RaDatagrid-row').first()).toBeVisible()

    const sorted = page.waitForRequest((req) =>
      req.url().includes('_ordering=mediaType')
    )
    await page.locator('thead').getByText('Media type', { exact: true }).click()
    await sorted
  })

  test(`${list}: sorts Platform by the name shown`, async ({ page }) => {
    await page.goto(`/#/${list}`)
    await expect(page.locator('tbody .RaDatagrid-row').first()).toBeVisible()

    const header = page.locator('thead').getByText('Platform', { exact: true })
    for (const ordering of ['platformName', '-platformName']) {
      const sorted = page.waitForResponse((res) =>
        res.url().includes(`_ordering=${ordering}&`)
      )
      await header.click()
      const { data } = await (await sorted).json()
      const names = querySql(
        `SELECT p.name FROM item i JOIN batch b ON b.id = i.batch
         LEFT JOIN platform p ON p.id = b.platform
         ${
           list === 'richItem'
             ? 'WHERE i.destructionDate IS NULL AND i.dispatchedDate IS NULL'
             : ''
         }
         ORDER BY p.name ${ordering.startsWith('-') ? 'DESC' : 'ASC'}
         LIMIT ${data.length}`
      ).map((row: any) => row.name)
      expect(data.map((row: any) => row.platformName)).toEqual(names)
    }
  })
}

test('ticking an item keeps the search, and leaving the list unticks it', async ({
  page
}) => {
  const { itemNumbers } = seedBatch(2)
  const batchNumber = itemNumbers[0].split('/')[0]
  const total = page.locator('.MuiTablePagination-displayedRows')
  const ticked = page.locator('.RaDatagrid-row input[type="checkbox"]:checked')

  await page.goto('/#/richItem')
  await page.getByPlaceholder('Search').fill(`${batchNumber}/`)
  await expect(total).toHaveText('1-2 of 2')
  await page
    .getByRole('row')
    .filter({ hasText: itemNumbers[0] })
    .getByRole('checkbox')
    .check()
  await expect(ticked).toHaveCount(1)
  await page.waitForTimeout(1000)
  await expect(total).toHaveText('1-2 of 2')
  await expect(page.getByPlaceholder('Search')).toHaveValue(`${batchNumber}/`)

  await page.goto('/#/')
  await expectWelcome(page)
  await page.goto('/#/richItem')
  await expect(page.locator('tbody .RaDatagrid-row').first()).toBeVisible()
  await expect(ticked).toHaveCount(0)
})

for (const list of ['richItem', 'allItems']) {
  test(`filters, actions and headers stay in view while scrolling ${list}`, async ({
    page
  }) => {
    await page.goto(`/#/${list}`)
    const rows = page.locator('tbody .RaDatagrid-row')
    await expect(rows.nth(60)).toBeVisible()

    const top = async (selector: string): Promise<number | undefined> =>
      (await page.locator(selector).first().boundingBox())?.y
    const filters = '.RaList-actions'
    const actions = '[data-test="bulk-actions-toolbar"]'
    const headers = '.RaDatagrid-headerCell'

    // scrolling down hides the app bar, so the filters take its place
    await rows.nth(20).getByRole('checkbox').check()
    await page.mouse.move(600, 400)
    await page.mouse.wheel(0, 600)
    await expect.poll(async () => await top(filters)).toBe(0)
    await expect.poll(async () => await top(actions)).toBe(64)
    await expect.poll(async () => await top(headers)).toBe(112)

    // let the scrolling finish: the one below would merge with the rest of it
    let last = -1
    await expect
      .poll(async () => {
        const before = last
        last = await page.evaluate(() => window.scrollY)
        return last - before
      })
      .toBe(0)

    // scrolling up brings it back, and they move below it
    await page.mouse.wheel(0, -150)
    await expect.poll(async () => await top(filters)).toBe(48)
    await expect.poll(async () => await top(actions)).toBe(112)
    await expect.poll(async () => await top(headers)).toBe(160)

    // not covered by the rows or the app bar
    await page.getByRole('button', { name: 'Unselect' }).click()
    await expect(page.locator('tbody input:checked')).toHaveCount(0)
  })
}

import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  errorMessage,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  seedVaultLocation,
  selectItems,
  userId
} from '../helpers'

// Faults found by exploratory testing that belong to no other spec

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

test('adding and editing an address is audited', async ({ page }) => {
  const fullAddress = `2 E2E Street ${Date.now()}`
  await page.goto('/#/address/create')
  await page.getByLabel('Full address').fill(fullAddress)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/#\/address\/\d+\/show/)
  const id = Number(/address\/(\d+)\/show/.exec(page.url())?.[1])

  await page.getByRole('link', { name: 'Edit' }).click()
  await page.getByLabel('Full address').fill(`${fullAddress}, Moved`)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/#\/address\/\d+\/show/)

  const audits = querySql<{ activityType: string; activityDetail: string }>(
    `SELECT user, activityType, activityDetail FROM audit
      WHERE resource = 'address' AND dataId = ? ORDER BY id`,
    id
  )
  expect(audits).toEqual([
    {
      user: userId('power'),
      activityType: 'CREATE',
      activityDetail: null
    },
    {
      user: userId('power'),
      activityType: 'EDIT',
      activityDetail: expect.stringContaining(fullAddress)
    }
  ])
})

test('a move that the server refuses is reported, and not audited', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(1)
  const name = `E2E-refused-${batchId}`
  const locationId = seedVaultLocation(name)
  await page.goto(`/#/batch/${batchId}/show`)
  await selectItems(page, itemNumbers)
  await page.getByRole('button', { name: 'Change Location' }).click()
  const dialog = page.locator('.MuiModal-root')
  const submit = dialog.getByRole('button', { name: 'Submit' })

  // remarks alone are not enough to submit
  await dialog.getByLabel('Edit remarks').fill('e2e')
  await expect(submit).toBeDisabled()

  await dialog.getByRole('combobox').click()
  await page.getByRole('option', { name, exact: true }).click()
  await page.route('**/api/tables/item/rows/**', async (route) => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        headers: {
          'Access-Control-Allow-Origin': 'http://localhost:5173',
          'Access-Control-Allow-Credentials': 'true'
        },
        body: JSON.stringify({ message: 'refused by the test' })
      })
    } else await route.continue()
  })
  await submit.click()
  await expect(errorMessage(page)).toContainText('refused by the test')
  expect(
    querySql(
      "SELECT id FROM audit WHERE activityType = 'MOVED' AND ? IN (dataId, subjectId)",
      locationId
    )
  ).toEqual([])
  expect(
    querySql('SELECT id FROM item WHERE vaultLocation = ?', locationId)
  ).toEqual([])
  expect(itemIds).toHaveLength(1)
})

test('every media type and code is offered, however many there are', async ({
  page
}) => {
  const { batchId } = seedBatch(0)
  const name = (kind: string, i: number): string =>
    `E2E-${kind}-${batchId}-${i}`
  for (let i = 0; i < 30; i++) {
    runSql(
      'INSERT INTO mediaType (name, active, itemSize) VALUES (?, 1, 1)',
      name('m', i)
    )
    runSql(
      'INSERT INTO catCode (id, name, active) VALUES (?, ?, 1)',
      name('c', i),
      name('c', i)
    )
  }
  await page.goto(`/#/richItem/create?batch=${batchId}`)
  await page.getByRole('combobox', { name: 'Media type' }).click()
  for (const i of [0, 29]) {
    await expect(
      page.getByRole('option', { name: name('m', i), exact: true })
    ).toHaveCount(1)
  }
  await page.keyboard.press('Escape')
  await page
    .locator('.MuiFormControl-root')
    .filter({ has: page.locator('label', { hasText: /^Code$/ }) })
    .last()
    .locator('.MuiSelect-select')
    .click()
  for (const i of [0, 29]) {
    await expect(
      page.getByRole('option', { name: name('c', i), exact: true })
    ).toHaveCount(1)
  }
})

test('a clone gets the next serial, of any length', async ({ page }) => {
  test.slow()
  const { batchId } = seedBatch(0)
  await page.goto(`/#/richItem/create?batch=${batchId}`)
  for (const label of ['Media type', 'Protective marking', 'Vault location']) {
    const box = page.getByRole('combobox', { name: label, exact: true })
    if ((await box.getAttribute('aria-expanded')) !== 'true') await box.click()
    await page.getByRole('option').first().click()
  }
  const serial = page.getByLabel('Consec/Sheets')
  await serial.fill('1250/2022')
  await page.getByRole('button', { name: /Save \/ Clone/ }).click()
  await expect(serial).toHaveValue('1251/2022')
})

test("items ticked on a batch's page are not still ticked on the next visit", async ({
  page
}) => {
  const { batchId, itemNumbers } = seedBatch(2)
  const checkbox = page
    .getByRole('row')
    .filter({ hasText: itemNumbers[0] })
    .getByRole('checkbox')

  await page.goto(`/#/batch/${batchId}/show`)
  await selectItems(page, itemNumbers)
  await expect(checkbox).toBeChecked()
  await page.getByRole('menuitem', { name: 'Batches' }).click()
  // the first page stays, hidden, until the code of the second has loaded
  await expect(page.getByRole('heading', { name: 'Batches' })).toBeVisible()
  await expect(checkbox).toHaveCount(0)
  await page.goBack()
  await expect(checkbox).toBeVisible()
  await expect(checkbox).not.toBeChecked()
})

test('the Active Platforms filter includes platforms of older batches', async ({
  page
}) => {
  const { batchId } = seedBatch(0)
  const platform = `E2E-platform-${batchId}`
  runSql('INSERT INTO platform (name, active) VALUES (?, 1)', platform)
  runSql(
    'UPDATE batch SET platform = (SELECT id FROM platform WHERE name = ?) WHERE id = ?',
    platform,
    batchId
  )
  for (let i = 0; i < 26; i++) seedBatch(0)

  await page.goto('/#/batch')
  await page.getByPlaceholder('Search').fill(`E2E-${batchId}`)
  // the search is sent once typing stops, and would drop a filter added sooner
  await expect(page).toHaveURL(new RegExp(`E2E-${batchId}`))
  await page.getByRole('button', { name: 'Add filter' }).click()
  const filtered = page.waitForRequest((request) =>
    decodeURIComponent(request.url()).includes('platform:[')
  )
  await page.getByRole('menuitemcheckbox', { name: 'Active Platforms' }).click()
  await filtered
  await expect(
    page.getByRole('row').filter({ hasText: platform })
  ).toBeVisible()
})

test('the Consec/Sheets guidance does not push the item form down', async ({
  page
}) => {
  const { batchId } = seedBatch(0)
  await page.goto(`/#/richItem/create?batch=${batchId}`)
  const card = page
    .locator('.MuiCard-root')
    .filter({ hasText: 'Consec/Sheets should contain' })
    .last()
  const sheets = page.getByLabel('Consec/Sheets')
  const protection = page.getByRole('combobox', { name: 'Protective marking' })
  await expect(protection).toBeVisible()
  await expect(async () => {
    const guidance = await card.boundingBox()
    const field = await sheets.boundingBox()
    const next = await protection.boundingBox()
    if (guidance === null || field === null || next === null)
      throw new Error('The form is not ready')
    expect(guidance.x).toBeGreaterThan(field.x + field.width)
    expect(guidance.y).toBeLessThan(field.y)
    expect(next.y - (field.y + field.height)).toBeLessThan(150)
  }).toPass()
})

test('the item form keeps its save buttons in view', async ({ page }) => {
  const { batchId, itemIds } = seedBatch(1)
  const save = page.getByRole('button', { name: /^Save/ }).first()
  const remarks = page.getByLabel('Remarks', { exact: true })
  for (const path of [`create?batch=${batchId}`, `${itemIds[0]}`]) {
    // the whole form fits
    await page.setViewportSize({ width: 1560, height: 784 })
    await page.goto(`/#/richItem/${path}`)
    await expect(remarks).toBeInViewport({ ratio: 1 })
    await expect(save).toBeInViewport({ ratio: 1 })
    // the form is taller than the window
    await page.setViewportSize({ width: 1280, height: 500 })
    await expect(remarks).not.toBeInViewport()
    await expect(save).toBeInViewport({ ratio: 1 })
  }
})

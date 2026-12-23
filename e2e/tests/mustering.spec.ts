import { type Locator } from '@playwright/test'
import { test, expect, type Page } from '../fixtures'
import {
  USERS,
  PASSWORD,
  login,
  querySql,
  runSql,
  seedBatch,
  seedVaultLocation,
  userId
} from '../helpers'

// "Anyone who can sign in can print the lists" (docs/processes/mustering.md),
// so these tests sign in with the read-only role.
const signIn = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    const w = window as unknown as { prints: number }
    w.prints = 0
    window.print = () => {
      w.prints++
    }
  })
  await login(page, USERS.default.username, PASSWORD)
  await expect(page.getByText('Recent Batches')).toBeVisible()
}

const prints = async (page: Page): Promise<number> =>
  await page.evaluate(() => (window as unknown as { prints: number }).prints)

/** Search the open list, and tick the row of each name. */
const searchAndTick = async (
  page: Page,
  search: string,
  names: string[]
): Promise<void> => {
  await page.getByRole('textbox', { name: 'Search' }).fill(search)
  await expect(page.locator('.RaDatagrid-tbody .RaDatagrid-row')).toHaveCount(
    names.length
  )
  for (const name of names) {
    await page
      .getByRole('row')
      .filter({ hasText: name })
      .getByRole('checkbox')
      .check()
  }
}

/** The part of the printed list whose title contains `title`. */
const section = (page: Page, title: string): Locator =>
  page.locator('.printable table').filter({ hasText: title })

const itemRow = (list: Locator, itemNumber: string): Locator =>
  list
    .locator('.RaDatagrid-tbody .RaDatagrid-row')
    .filter({ hasText: itemNumber })

const setItem = (id: number, values: Record<string, unknown>): void => {
  const columns = Object.keys(values)
  runSql(
    `UPDATE item SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`,
    ...Object.values(values),
    id
  )
}

const now = (): string => new Date().toISOString()

const seedDispatch = (name: string): number => {
  runSql(
    `INSERT INTO dispatch (vault, name, createdAt, createdBy, toName, toAddress)
     VALUES ('VAULT', ?, ?, ?, 'E2E', (SELECT id FROM address LIMIT 1))`,
    name,
    now(),
    userId('power')
  )
  return querySql<{ id: number }>(
    'SELECT id FROM dispatch WHERE name = ?',
    name
  )[0].id
}

const seedDestruction = (name: string): number => {
  runSql(
    `INSERT INTO destruction (vault, name, createdAt, createdBy)
     VALUES ('VAULT', ?, ?, ?)`,
    name,
    now(),
    userId('power')
  )
  return querySql<{ id: number }>(
    'SELECT id FROM destruction WHERE name = ?',
    name
  )[0].id
}

test('the location muster list has the items on each ticked shelf', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(8)
  const prefix = `E2E-muster-${batchId}`
  const shelf = seedVaultLocation(`${prefix}-A`)
  const otherShelf = seedVaultLocation(`${prefix}-B`)
  const markings = querySql<{ id: number; name: string }>(
    'SELECT id, name FROM protectiveMarking WHERE active = 1 ORDER BY id LIMIT 2'
  )
  itemIds.forEach((id) => {
    setItem(id, { vaultLocation: shelf, protectiveMarking: markings[0].id })
  })
  const dispatch = seedDispatch(prefix)
  const destruction = seedDestruction(prefix)
  const [
    inVault,
    otherMarking,
    toDispatch,
    toDestroy,
    onLoan,
    sent,
    destroyed,
    elsewhere
  ] = itemIds
  setItem(inVault, { musterRemarks: 'Top shelf, blue case' })
  setItem(otherMarking, { protectiveMarking: markings[1].id })
  // still on the shelf until they are sent or destroyed
  setItem(toDispatch, { dispatchJob: dispatch })
  setItem(toDestroy, { destruction })
  // no longer on the shelf
  setItem(onLoan, { loanedTo: userId('other'), loanedDate: now() })
  setItem(sent, { dispatchJob: dispatch, dispatchedDate: now() })
  setItem(destroyed, { destruction, destructionDate: now() })
  setItem(elsewhere, { vaultLocation: otherShelf })

  await signIn(page)
  await page.goto('/#/vaultLocation')
  await searchAndTick(page, `${prefix}-`, [`${prefix}-A`, `${prefix}-B`])
  await page.getByRole('button', { name: 'Location Muster List' }).click()

  const list = section(page, `100% Muster List for ${prefix}-A`)
  await expect(list.locator('.RaDatagrid-tbody .column-itemNumber')).toHaveText(
    itemNumbers.slice(0, 4)
  )
  await expect(list).toContainText(/, ?4 items/)
  await expect(list).toContainText(
    'The 4 items listed above have been 100% mustered by:'
  )
  await expect(
    itemRow(list, itemNumbers[0]).locator('.column-musterRemarks')
  ).toHaveText('Top shelf, blue case')

  // the count for each protective marking
  const counts = list.locator('table').filter({
    has: page.getByRole('columnheader', { name: 'PM', exact: true })
  })
  await expect(
    counts.getByRole('row', { name: `${markings[0].name} 3`, exact: true })
  ).toBeVisible()
  await expect(
    counts.getByRole('row', { name: `${markings[1].name} 1`, exact: true })
  ).toBeVisible()

  // the other shelf has a list of its own
  const otherList = section(page, `100% Muster List for ${prefix}-B`)
  await expect(
    otherList.locator('.RaDatagrid-tbody .column-itemNumber')
  ).toHaveText([itemNumbers[7]])
  await expect(otherList).toContainText('The 1 items listed above')

  await page.getByRole('button', { name: 'Print', exact: true }).click()
  expect(await prints(page)).toBe(1)
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('.printable')).toHaveCount(0)
})

test('the user muster list has the items each ticked user has on loan', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers } = seedBatch(4)
  const prefix = `E2E-muster-${batchId}`
  const [holder, otherHolder] = ['A', 'B'].map((suffix) => {
    const name = `${prefix}-${suffix}`
    // a holder needs no password: nobody signs in as them
    runSql(
      `INSERT INTO _users (name, username, hashed_password, is_superuser,
         departedDate, createdAt, createdBy)
       VALUES (?, ?, '', 0, '2126-01-01 00:00:00', ?, 1)`,
      name,
      name,
      now()
    )
    return querySql<{ id: number }>(
      'SELECT id FROM _users WHERE username = ?',
      name
    )[0].id
  })
  const [project] = querySql<{ id: number; name: string }>(
    'SELECT id, name FROM project ORDER BY id LIMIT 1'
  )
  // a different id from the project's, so that a mix-up shows
  const [platform] = querySql<{ id: number; name: string }>(
    'SELECT id, name FROM platform WHERE id <> ? ORDER BY id LIMIT 1',
    project.id
  )
  runSql(
    'UPDATE batch SET project = ?, platform = ? WHERE id = ?',
    project.id,
    platform.id,
    batchId
  )
  const loanedDate = '2026-03-14T12:00:00.000Z'
  setItem(itemIds[0], { loanedTo: holder, loanedDate, consecSheets: 'LEP' })
  setItem(itemIds[1], { loanedTo: holder, loanedDate })
  setItem(itemIds[2], { loanedTo: otherHolder, loanedDate })
  // the last item stays in the vault

  await signIn(page)
  await page.goto('/#/_users')
  await searchAndTick(page, `${prefix}-`, [`${prefix}-A`, `${prefix}-B`])
  await page.getByRole('button', { name: 'User Muster List' }).click()

  const list = section(page, `VAL - Loans to ${prefix}-A`)
  await expect(list.locator('.RaDatagrid-tbody .RaDatagrid-row')).toHaveCount(2)
  await expect(list).toContainText('2 Items Currently Booked Out')
  await expect(list).toContainText(
    'The 2 items listed above have been 100% mustered by:'
  )
  const row = itemRow(list, itemNumbers[0])
  await expect(row).toContainText(`${project.name} / ${platform.name}`)
  await expect(row).toContainText('LEP')
  await expect(row).toContainText(
    await page.evaluate((d) => new Date(d).toLocaleDateString(), loanedDate)
  )
  await expect(itemRow(list, itemNumbers[1])).toBeVisible()

  const otherList = section(page, `VAL - Loans to ${prefix}-B`)
  await expect(
    otherList.locator('.RaDatagrid-tbody .RaDatagrid-row')
  ).toHaveCount(1)
  await expect(itemRow(otherList, itemNumbers[2])).toBeVisible()
  await expect(otherList).toContainText('1 Items Currently Booked Out')

  await page.getByRole('button', { name: 'Print', exact: true }).click()
  expect(await prints(page)).toBe(1)
})

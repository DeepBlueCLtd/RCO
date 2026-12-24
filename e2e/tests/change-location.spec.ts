import { type Locator } from '@playwright/test'
import { test, expect, type Page } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  seedVaultLocation,
  selectItems,
  userId
} from '../helpers'

const locations = (itemIds: number[]): number[] =>
  querySql<{ vaultLocation: number }>(
    `SELECT vaultLocation FROM item WHERE id IN (${itemIds.join(
      ','
    )}) ORDER BY id`
  ).map((r) => r.vaultLocation)

interface AuditRow {
  user: number
  resource: string
  dataId: number
  activityDetail: string
  subjectResource: string
  subjectId: number
}

/** The audit entries for moves of an item, whichever way round they name it. */
const moves = (itemId: number): AuditRow[] =>
  querySql<AuditRow>(
    `SELECT user, resource, dataId, activityDetail, subjectResource, subjectId
     FROM audit
     WHERE activityType = 'MOVED'
       AND ((resource = 'item' AND dataId = ?)
         OR (subjectResource = 'item' AND subjectId = ?))
     ORDER BY resource, activityDetail`,
    itemId,
    itemId
  )

/** Two new locations, and a batch whose items are in the first of them. */
const seed = (
  count: number
): ReturnType<typeof seedBatch> & {
  from: { id: number; name: string }
  to: { id: number; name: string }
} => {
  const batch = seedBatch(count)
  const prefix = `E2E-move-${batch.batchId}`
  const [from, to] = ['from', 'to'].map((suffix) => {
    const name = `${prefix}-${suffix}`
    return { id: seedVaultLocation(name), name }
  })
  runSql(
    'UPDATE item SET vaultLocation = ? WHERE batch = ?',
    from.id,
    batch.batchId
  )
  return { ...batch, from, to }
}

const openBatch = async (page: Page, batchId: number): Promise<void> => {
  await login(page, USERS.user.username)
  await expectWelcome(page)
  await page.goto(`/#/batch/${batchId}/show`)
}

const changeLocation = (page: Page): Locator =>
  page.getByRole('button', { name: 'Change Location' })

const dialogOf = (page: Page): Locator => page.locator('.MuiModal-root')

const pickLocation = async (page: Page, name: string): Promise<void> => {
  await dialogOf(page).getByRole('combobox').click()
  await page.getByRole('option', { name, exact: true }).click()
}

test('a user moves the ticked items to another location, and the move is audited', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers, from, to } = seed(3)
  await openBatch(page, batchId)
  await selectItems(page, itemNumbers.slice(0, 2))
  await changeLocation(page).click()

  await pickLocation(page, to.name)
  await dialogOf(page).getByLabel('Edit remarks').fill('Shelf repainted')
  await dialogOf(page).getByRole('button', { name: 'Submit' }).click()

  // the third item wasn't ticked
  await expect.poll(() => locations(itemIds)).toEqual([to.id, to.id, from.id])
  await expect(dialogOf(page)).toHaveCount(0)
  for (const [i, name] of [to.name, to.name, from.name].entries()) {
    await expect(
      page.getByRole('row').filter({ hasText: itemNumbers[i] })
    ).toContainText(name)
  }

  // against the item, the old location and the new one
  for (const i of [0, 1]) {
    const item = { resource: 'item', dataId: itemIds[i] }
    const subject = { subjectResource: 'item', subjectId: itemIds[i] }
    const user = userId('user')
    await expect
      .poll(() => moves(itemIds[i]))
      .toEqual([
        {
          user,
          ...item,
          activityDetail: `Moved to ${to.name}`,
          subjectResource: 'vaultLocation',
          subjectId: to.id
        },
        {
          user,
          ...item,
          activityDetail: `Removed from ${from.name} Remarks: Shelf repainted`,
          subjectResource: 'vaultLocation',
          subjectId: from.id
        },
        {
          user,
          resource: 'vaultLocation',
          dataId: to.id,
          activityDetail: `V${itemNumbers[i]} added`,
          ...subject
        },
        {
          user,
          resource: 'vaultLocation',
          dataId: from.id,
          activityDetail: `V${itemNumbers[i]} removed`,
          ...subject
        }
      ])
  }
  expect(moves(itemIds[2])).toEqual([])
})

test('an item already in the chosen location is not audited as moved', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers, to } = seed(2)
  runSql('UPDATE item SET vaultLocation = ? WHERE id = ?', to.id, itemIds[1])
  await openBatch(page, batchId)
  await selectItems(page, itemNumbers)
  await changeLocation(page).click()
  await pickLocation(page, to.name)
  await dialogOf(page).getByRole('button', { name: 'Submit' }).click()

  await expect.poll(() => locations(itemIds)).toEqual([to.id, to.id])
  await expect.poll(() => moves(itemIds[0]).length).toBe(4)
  // the entries are written in the background: allow time for a wrong one
  await page.waitForTimeout(2000)
  expect(moves(itemIds[1])).toEqual([])
})

test('items ticked on different pages of the list are all audited', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers, from, to } = seed(11)
  await openBatch(page, batchId)
  await page.getByRole('combobox', { name: 'Rows per page' }).click()
  await page.getByRole('option', { name: '10', exact: true }).click()
  const rows = page
    .locator('.RaDatagrid-tbody .RaDatagrid-row')
    .filter({ hasText: `E2E-${batchId}/` })
  const tickFirst = async (): Promise<number> => {
    const text = await rows.first().innerText()
    await rows.first().getByRole('checkbox').check()
    const number = /E2E-\d+\/\d+/.exec(text)?.[0] ?? ''
    return itemNumbers.indexOf(number)
  }
  await expect(rows).toHaveCount(10)
  const first = await tickFirst()
  await page.getByRole('button', { name: 'Go to next page' }).click()
  await expect(rows).toHaveCount(1)
  const second = await tickFirst()

  await changeLocation(page).click()
  await pickLocation(page, to.name)
  await dialogOf(page).getByRole('button', { name: 'Submit' }).click()

  await expect
    .poll(() => locations([itemIds[first], itemIds[second]]))
    .toEqual([to.id, to.id])
  for (const i of [first, second]) {
    await expect
      .poll(() => moves(itemIds[i]).map((m) => m.activityDetail.trim()))
      .toEqual([
        `Moved to ${to.name}`,
        `Removed from ${from.name}`,
        `V${itemNumbers[i]} added`,
        `V${itemNumbers[i]} removed`
      ])
  }
})

test('cancelling a move changes nothing, and inactive locations are not offered', async ({
  page
}) => {
  const { batchId, itemIds, itemNumbers, from, to } = seed(1)
  runSql('UPDATE vaultLocation SET active = 0 WHERE id = ?', from.id)
  await openBatch(page, batchId)
  await selectItems(page, itemNumbers)
  await changeLocation(page).click()
  await dialogOf(page).getByRole('combobox').click()
  const option = (name: string): Locator =>
    page.getByRole('option', { name, exact: true })
  await expect(option(to.name)).toBeVisible()
  await expect(option(from.name)).toHaveCount(0)
  await option(to.name).click()
  await dialogOf(page).getByRole('button', { name: 'Cancel' }).click()

  await expect(dialogOf(page)).toHaveCount(0)
  expect(locations(itemIds)).toEqual([from.id])
  expect(moves(itemIds[0])).toEqual([])
})

test('an item on loan cannot be moved', async ({ page }) => {
  const { batchId, itemIds, itemNumbers } = seed(2)
  runSql(
    'UPDATE item SET loanedTo = ?, loanedDate = ? WHERE id = ?',
    userId('other'),
    new Date().toISOString(),
    itemIds[1]
  )
  await openBatch(page, batchId)
  await selectItems(page, [itemNumbers[0]])
  await expect(changeLocation(page)).toBeEnabled()
  await selectItems(page, [itemNumbers[1]])
  await expect(changeLocation(page)).toBeDisabled()
})

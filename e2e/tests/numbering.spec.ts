import { type Page } from '@playwright/test'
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

// VAL numbers a record just after saving it, so when two people create one at
// the same moment, each finds the other's without a number.

type Job = 'dispatch' | 'destruction'

const HOUR = 60 * 60 * 1000

/** Insert a dispatch or destruction that has no number (yet). */
const insertUnnumbered = (job: Job, createdAt = new Date()): void => {
  const extra =
    job === 'dispatch' ? { toName: 'E2E colleague', toAddress: 1 } : {}
  const row = {
    vault: 'VAULT',
    createdAt: createdAt.toISOString(),
    createdBy: userId('user'),
    ...extra
  }
  const columns = Object.keys(row)
  runSql(
    `INSERT INTO ${job} (${columns.join()}) VALUES (${columns
      .map(() => '?')
      .join()})`,
    ...Object.values(row)
  )
}

/** Run `action` once, just before a request to list these records is sent. */
const beforeListing = async (
  page: Page,
  url: RegExp,
  action: () => void
): Promise<void> => {
  let done = false
  await page.route(url, async (route) => {
    if (!done && route.request().method() === 'GET') {
      done = true
      action()
    }
    await route.continue()
  })
}

const openForm = async (page: Page, job: Job): Promise<void> => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await page.goto(`/#/${job}/create`)
  if (job === 'dispatch') {
    await page.getByLabel('To name').fill('E2E numbering')
    await page.getByLabel('To address').click()
    await page.getByRole('option').first().click()
  } else {
    await page.getByLabel('Remarks').fill('E2E numbering')
  }
}

/** Save the new record. Its number must be valid, and no one else's. */
const saveAndCheckNumber = async (page: Page, job: Job): Promise<void> => {
  await page.getByRole('button', { name: /^(Save|Create)$/ }).click()
  await expect(page).toHaveURL(new RegExp(`#/${job}/\\d+/show`))
  const id = Number(/(\d+)\/show/.exec(page.url())?.[1])
  const name = (): string | null =>
    querySql<{ name: string | null }>(
      `SELECT name FROM ${job} WHERE id = ?`,
      id
    )[0].name
  await expect
    .poll(name)
    .toMatch(new RegExp(`^VAULT/\\d+/${new Date().getFullYear()}$`))
  expect(querySql(`SELECT id FROM ${job} WHERE name = ?`, name())).toHaveLength(
    1
  )
}

for (const job of ['dispatch', 'destruction'] as const) {
  test(`a ${job} that never got its number doesn't stop new ones`, async ({
    page
  }) => {
    await openForm(page, job)
    insertUnnumbered(job, new Date(Date.now() - HOUR))
    await saveAndCheckNumber(page, job)
  })
}

test('a dispatch is numbered while a colleague is creating one', async ({
  page
}) => {
  await openForm(page, 'dispatch')
  await beforeListing(page, /\/dispatch\/rows\?.*createdAt__gte/, () => {
    insertUnnumbered('dispatch')
  })
  await saveAndCheckNumber(page, 'dispatch')
})

test('two people adding items to a batch get different numbers', async ({
  page
}) => {
  const { batchId, itemIds } = seedBatch(1)
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await page.goto(`/#/richItem/create?batch=${batchId}`)
  for (const label of ['Media type', 'Protective marking', 'Vault location']) {
    await page.getByRole('combobox', { name: label }).click()
    await page.getByRole('option').first().click()
  }
  // a colleague's item is saved after ours, but before ours is numbered
  await beforeListing(page, /\/item\/rows\?.*batch/, () => {
    runSql(
      `INSERT INTO item (itemNumber, batch, createdAt, createdBy, mediaType,
         protectiveMarking, protectionString)
       SELECT '', batch, createdAt, createdBy, mediaType, protectiveMarking,
         protectionString
       FROM item WHERE id = ?`,
      itemIds[0]
    )
  })
  await page.getByRole('button', { name: /Save \/ New/ }).click()
  await expect(
    page.getByText(`Item VE2E-${batchId}/2 has been saved`)
  ).toBeVisible()
})

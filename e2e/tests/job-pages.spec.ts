import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  errorMessage,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  userId
} from '../helpers'

// The forms, buttons and lists of dispatches and destructions

const unique = (name: string): string =>
  `E2E/${name}/${process.pid}/${Date.now()}`

const seedDispatch = (
  name: string,
  dates: { dispatchedAt?: string; receiptReceived?: string } = {}
): number => {
  runSql(
    `INSERT INTO dispatch (vault, name, createdAt, createdBy, dispatchedAt, receiptReceived, toName, toAddress)
     VALUES ('VAULT', ?, ?, ?, ?, ?, 'E2E Recipient', (SELECT MIN(id) FROM address))`,
    name,
    new Date().toISOString(),
    userId('power'),
    dates.dispatchedAt ?? null,
    dates.receiptReceived ?? null
  )
  return querySql<{ id: number }>(
    'SELECT id FROM dispatch WHERE name = ?',
    name
  )[0].id
}

const seedDestruction = (name: string, finalisedAt?: string): number => {
  runSql(
    `INSERT INTO destruction (vault, name, createdAt, createdBy, finalisedAt)
     VALUES ('VAULT', ?, ?, ?, ?)`,
    name,
    new Date().toISOString(),
    userId('power'),
    finalisedAt ?? null
  )
  return querySql<{ id: number }>(
    'SELECT id FROM destruction WHERE name = ?',
    name
  )[0].id
}

test.beforeEach(async ({ page }) => {
  await login(page, USERS.power.username)
  await expectWelcome(page)
})

test('creating a destruction opens it, not one that a colleague has just created', async ({
  page
}) => {
  const remarks = unique('mine')
  await page.goto('/#/destruction/create')
  await page.getByLabel('Remarks').fill(remarks)
  await page.waitForLoadState('networkidle')
  seedDestruction(unique('theirs'))
  await page.getByRole('button', { name: 'Create' }).click()

  await expect(page).toHaveURL(/#\/destruction\/\d+\/show/)
  const [{ id }] = querySql<{ id: number }>(
    'SELECT id FROM destruction WHERE remarks = ?',
    remarks
  )
  await expect(page).toHaveURL(new RegExp(`/destruction/${id}/show$`))
  await expect(page.getByText(remarks)).toBeVisible()
})

test('a dispatch without remarks can be edited', async ({ page }) => {
  const id = seedDispatch(unique('no remarks'))
  await page.goto(`/#/dispatch/${id}`)
  await page.getByLabel('To name').fill('E2E New Recipient')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(new RegExp(`/dispatch/${id}/show$`))
  expect(
    querySql('SELECT toName, remarks FROM dispatch WHERE id = ?', id)
  ).toEqual([{ toName: 'E2E New Recipient', remarks: null }])
  await expect(errorMessage(page)).toHaveCount(0)
})

test('a hastener is offered only until the receipt is back', async ({
  page
}) => {
  const dispatchedAt = new Date().toISOString()
  const waiting = seedDispatch(unique('waiting'), { dispatchedAt })
  const received = seedDispatch(unique('received'), {
    dispatchedAt,
    receiptReceived: dispatchedAt
  })
  const hastener = page.getByRole('button', { name: 'Print Hastener' })
  const receipt = page.getByRole('button', { name: 'Print Receipt' })

  await page.goto(`/#/dispatch/${received}/show`)
  await expect(receipt).toBeVisible()
  await expect(hastener).toHaveCount(0)
  await page.goto(`/#/dispatch/${waiting}/show`)
  await expect(hastener).toBeVisible()
})

test('a finalised destruction cannot be edited by its address', async ({
  page
}) => {
  const done = seedDestruction(unique('done'), new Date().toISOString())
  await page.goto(`/#/destruction/${done}`)
  await expect(page).toHaveURL(new RegExp(`/destruction/${done}/show$`))

  const pending = seedDestruction(unique('pending'))
  await page.goto(`/#/destruction/${pending}`)
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible()
})

test('a destroyed item cannot be edited', async ({ page }) => {
  const { itemIds } = seedBatch(2)
  const [destroyed, live] = itemIds
  const now = new Date().toISOString()
  runSql(
    'UPDATE item SET destruction = ?, destructionDate = ? WHERE id = ?',
    seedDestruction(unique('item'), now),
    now,
    destroyed
  )
  const edit = page.getByRole('link', { name: 'Edit' })

  await page.goto(`/#/richItem/${live}/show`)
  await expect(edit).toBeVisible()
  await page.goto(`/#/richItem/${destroyed}/show`)
  await expect(page.getByText('Destroyed at:')).toBeVisible()
  await expect(edit).toHaveCount(0)

  await page.goto(`/#/richItem/${destroyed}`)
  await expect(page).toHaveURL(new RegExp(`/richItem/${destroyed}/show$`))
})

for (const { resource, label, seed } of [
  {
    resource: 'dispatch',
    label: 'Dispatched',
    seed: (name: string, date?: string) =>
      seedDispatch(name, { dispatchedAt: date })
  },
  { resource: 'destruction', label: 'Destroyed', seed: seedDestruction }
]) {
  test(`the ${resource} list can be switched between pending and ${label.toLowerCase()}`, async ({
    page
  }) => {
    const name = unique('listed')
    const pending = `${name}/pending`
    const done = `${name}/done`
    seed(pending)
    seed(done, new Date().toISOString())
    const row = (name: string): ReturnType<typeof page.getByRole> =>
      page.getByRole('cell', { name, exact: true })
    const addFilter = async (name: string): Promise<void> => {
      await page.getByRole('button', { name: 'Add filter' }).click()
      await page.getByRole('menuitemcheckbox', { name, exact: true }).click()
    }

    await page.goto(`/#/${resource}`)
    await page.getByPlaceholder('Search').fill(name)
    await expect(row(pending)).toBeVisible()
    await expect(row(done)).toHaveCount(0)

    await addFilter(label)
    await expect(row(done)).toBeVisible()
    await expect(row(pending)).toHaveCount(0)

    await addFilter(`Not ${label}`)
    await expect(row(pending)).toBeVisible()
    await expect(row(done)).toHaveCount(0)
  })
}

import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  errorMessage,
  querySql,
  runSql,
  seedBatch,
  userId
} from '../helpers'

interface UserRow {
  id: number
  departedDate: string | null
  updateBefore: string | null
}

const userRow = (username: string): UserRow | undefined =>
  querySql<UserRow>(
    'SELECT id, departedDate, updateBefore FROM _users WHERE username = ?',
    username
  )[0]

const roleOf = (id: number): number | undefined =>
  querySql<{ role_id: number }>(
    'SELECT role_id FROM _users_roles WHERE user_id = ?',
    id
  )[0]?.role_id

test('a power user creates a user, who can then log in', async ({
  page,
  browser
}) => {
  const username = `e2e-new-${Date.now()}`
  const password = 'Nw7#pLq2Xv9!'
  await login(page, USERS.power.username)
  await expectWelcome(page)

  await page.goto('/#/_users/create')
  await page.getByLabel('Name', { exact: true }).fill('E2E New User')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill(password)
  await page.locator('#demo-simple-select-filled').click()
  await page.getByRole('option', { name: 'RCO User' }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect.poll(() => userRow(username)).toBeDefined()
  const created = userRow(username) as UserRow
  await expect.poll(() => roleOf(created.id)).toBe(2)
  // the temporary password must be changed within the hour
  expect(created.updateBefore).not.toBeNull()

  // audited once, against the new user
  await expect(page).toHaveURL(new RegExp(`/_users/${created.id}/show$`))
  expect(
    querySql(
      `SELECT user, activityDetail, securityRelated FROM audit
        WHERE resource = '_users' AND activityType = 'CREATE' AND dataId = ?`,
      created.id
    )
  ).toEqual([
    {
      user: userId('power'),
      activityDetail: 'User Created',
      securityRelated: 1
    }
  ])

  // the new user logs in with the temporary password
  const other = await browser.newPage()
  await login(other, username, password)
  await expectWelcome(other)
  await expect(
    other.getByText('Please update your password before it expires.')
  ).toBeVisible()
  await other.close()
})

test('a username that is taken is refused, and its owner keeps their role', async ({
  page
}) => {
  const username = `e2e-taken-${Date.now()}`
  await login(page, USERS.power.username)
  await expectWelcome(page)

  const create = async (name: string, role: string): Promise<void> => {
    await page.goto('/#/_users/create')
    await page.getByLabel('Name', { exact: true }).fill(name)
    await page.getByLabel('Username').fill(username)
    await page.getByLabel('Password').fill('Nw7#pLq2Xv9!')
    await page.locator('#demo-simple-select-filled').click()
    await page.getByRole('option', { name: role }).click()
    await page.getByRole('button', { name: 'Save' }).click()
  }
  await create('E2E First', 'RCO Power User')
  await expect(page).toHaveURL(/\/_users\/\d+\/show$/)
  const owner = userRow(username) as UserRow
  expect(roleOf(owner.id)).toBe(3)

  await create('E2E Second', 'None')
  await expect(errorMessage(page)).toHaveText(
    `The username "${username}" is already taken`
  )
  // still on the form, so the username can be corrected
  await expect(page).toHaveURL(/\/_users\/create$/)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue(
    'E2E Second'
  )

  expect(roleOf(owner.id)).toBe(3)
  expect(
    querySql('SELECT name FROM _users WHERE username = ?', username)
  ).toEqual([{ name: 'E2E First' }])
  expect(
    querySql(
      "SELECT id FROM audit WHERE activityType = 'ROLE_CHANGED' AND dataId = ?",
      owner.id
    )
  ).toHaveLength(1)
})

test('a departed user can no longer log in, until they return', async ({
  page,
  browser
}) => {
  // not departed yet (also when the test is repeated)
  runSql(
    'UPDATE _users SET departedDate = ? WHERE id = ?',
    new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
    userId('leaver')
  )
  await login(page, USERS.power.username)
  await expectWelcome(page)

  await page.goto(`/#/_users/${userId('leaver')}/show`)
  // only the button that applies is shown
  const depart = page.getByRole('button', { name: 'Depart organisation' })
  const comeBack = page.getByRole('button', { name: 'Return to organisation' })
  await expect(depart).toBeEnabled()
  await expect(comeBack).toHaveCount(0)
  await depart.click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect
    .poll(() => userRow(USERS.leaver.username)?.departedDate ?? null)
    .not.toBeNull()

  const other = await browser.newPage()
  await login(other, USERS.leaver.username)
  await expect(errorMessage(other)).toHaveText(/User has departed organisation/)

  // the page shows today's date, without a reload
  const today = new Date().toLocaleDateString('en-US')
  await expect(page.getByRole('row', { name: /^Departed/ })).toContainText(
    today
  )
  await expect(comeBack).toBeEnabled()
  await expect(depart).toHaveCount(0)
  await comeBack.click()
  await expect(depart).toBeEnabled()
  await expect(comeBack).toHaveCount(0)
  await login(other, USERS.leaver.username)
  await expectWelcome(other)
  await other.close()
})

test('an rco-user can only assign roles up to their own', async ({ page }) => {
  test.slow()
  const username = `e2e-user-made-${Date.now()}`
  await login(page, USERS.user.username)
  await expectWelcome(page)

  await page.goto('/#/_users/create')
  await page.getByLabel('Name', { exact: true }).fill('E2E User Made')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill('Nw7#pLq2Xv9!')
  await page.locator('#demo-simple-select-filled').click()
  await expect(page.getByRole('option', { name: 'RCO User' })).toBeVisible()
  await expect(
    page.getByRole('option', { name: 'RCO Power User' })
  ).toHaveCount(0)
  await page.getByRole('option', { name: 'RCO User' }).click()
  await page.getByRole('button', { name: 'Save' }).click()

  await expect.poll(() => userRow(username)).toBeDefined()
  const created = userRow(username) as UserRow
  await expect.poll(() => roleOf(created.id)).toBe(2)
  // audited as the rco-user's change (soul gives new users the default role)
  expect(
    querySql<{ user: number; activityDetail: string }>(
      "SELECT user, activityDetail FROM audit WHERE activityType = 'ROLE_CHANGED' AND dataId = ?",
      created.id
    )
  ).toEqual([
    {
      user: userId('user'),
      activityDetail: 'Role changed from default to rco-user'
    }
  ])
})

test("an rco-user cannot change a power user's role", async ({ page }) => {
  await login(page, USERS.user.username)
  await expectWelcome(page)
  await page.goto(`/#/_users/${userId('power')}`)
  await expect(page.locator('#demo-simple-select-filled')).toHaveAttribute(
    'aria-disabled',
    'true'
  )
  await expect(page.locator('#demo-simple-select-filled')).toHaveText(
    'RCO Power User'
  )
})

// soul >= 0.12.2 stores new users with is_superuser 'false' (a string):
// the app must not read that as a superuser
test('a power user can change the role of a user they just created', async ({
  page
}) => {
  test.slow()
  const username = `e2e-role-later-${Date.now()}`
  await login(page, USERS.power.username)
  await expectWelcome(page)

  await page.goto('/#/_users/create')
  await page.getByLabel('Name', { exact: true }).fill('E2E Role Later')
  await page.getByLabel('Username').fill(username)
  await page.getByLabel('Password').fill('Nw7#pLq2Xv9!')
  await page.locator('#demo-simple-select-filled').click()
  await page.getByRole('option', { name: 'RCO User' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect.poll(() => userRow(username)).toBeDefined()
  const created = userRow(username) as UserRow
  await expect.poll(() => roleOf(created.id)).toBe(2)

  await page.goto(`/#/_users/${created.id}`)
  const role = page.locator('#demo-simple-select-filled')
  await expect(role).toHaveText('RCO User')
  await expect(role).not.toHaveAttribute('aria-disabled', 'true')
  await role.click()
  await page.getByRole('option', { name: 'RCO Power User' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect.poll(() => roleOf(created.id)).toBe(3)
})

/** A user of the test's own, who can't log in */
const seedUser = (): { id: number; username: string } => {
  const username = `e2e-seeded-${process.pid}-${Date.now()}`
  runSql(
    `INSERT INTO _users (name, hashed_password, username, is_superuser, departedDate, createdAt, createdBy)
     VALUES ('E2E Seeded', 'x', ?, 0, '2099-01-01T00:00:00.000Z', ?, ?)`,
    username,
    new Date().toISOString(),
    userId('power')
  )
  const { id } = userRow(username) as UserRow
  runSql('INSERT INTO _users_roles (user_id, role_id) VALUES (?, 2)', id)
  return { id, username }
}

test("a user's name, username and departure date can be edited", async ({
  page
}) => {
  const { id, username } = seedUser()
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await page.goto(`/#/_users/${id}`)
  await page.getByLabel('Name', { exact: true }).fill('E2E Renamed')
  await page.getByLabel('Username').fill(`${username}-2`)
  await page.getByLabel('Departure Date').fill('2098-06-01T09:00')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(new RegExp(`/_users/${id}/show$`))

  const [user] = querySql<{ name: string; departedDate: string }>(
    'SELECT name, departedDate FROM _users WHERE username = ?',
    `${username}-2`
  )
  expect(user.name).toBe('E2E Renamed')
  expect(user.departedDate).toContain('2098-06-01')
  expect(roleOf(id)).toBe(2)
  const audits = querySql<{ activityDetail: string }>(
    "SELECT activityDetail FROM audit WHERE resource = '_users' AND dataId = ?",
    id
  )
  expect(audits.map((a) => JSON.parse(a.activityDetail))).toEqual([
    {
      'Previous values': {
        name: 'E2E Seeded',
        username,
        departedDate: '2099-01-01T00:00:00.000Z'
      }
    }
  ])
})

test('a user cannot be renamed to a username that is taken', async ({
  page
}) => {
  const { id, username } = seedUser()
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await page.goto(`/#/_users/${id}`)
  await page.getByLabel('Username').fill(USERS.user.username)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(errorMessage(page)).toHaveText(
    `The username "${USERS.user.username}" is already taken`
  )
  expect(userRow(username)?.id).toBe(id)
})

test('a user who holds items cannot be given a departure date that has passed', async ({
  page
}) => {
  const { id, username } = seedUser()
  const { itemIds } = seedBatch(1)
  runSql(
    'UPDATE item SET loanedTo = ?, loanedDate = ? WHERE id = ?',
    id,
    new Date().toISOString(),
    itemIds[0]
  )
  await login(page, USERS.power.username)
  await expectWelcome(page)
  await page.goto(`/#/_users/${id}`)
  await page.getByLabel('Departure Date').fill('2026-01-01T09:00')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText(/still has items on loan/)).toBeVisible()
  expect(userRow(username)?.departedDate).toContain('2099')
})

test('the user page shows the whole table of loaned items', async ({
  page
}) => {
  const id = userId('user')
  const { itemIds, itemNumbers } = seedBatch(1)
  runSql('UPDATE item SET loanedTo = ? WHERE id = ?', id, itemIds[0])
  await login(page, USERS.power.username)
  await expectWelcome(page)

  await page.setViewportSize({ width: 1550, height: 800 })
  await page.goto(`/#/_users/${id}/show`)
  const row = page.getByRole('row').filter({ hasText: itemNumbers[0] })
  await expect(row).toBeVisible()
  await expect(
    page.getByRole('columnheader', { name: 'Platform' })
  ).toBeInViewport({ ratio: 1 })

  // on a narrower screen the table scrolls, not the page
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      )
    )
    .toBe(0)
  await row.getByRole('checkbox').click()
  await page.getByRole('button', { name: 'Loan return' }).click()
  await expect(page.locator('.MuiModal-root')).toBeVisible()
})

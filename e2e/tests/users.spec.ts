import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  expectWelcome,
  errorMessage,
  querySql,
  runSql,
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

  // the new user logs in with the temporary password
  const other = await browser.newPage()
  await login(other, username, password)
  await expectWelcome(other)
  await expect(
    other.getByText('Please update your password before it expires.')
  ).toBeVisible()
  await other.close()
})

test('a departed user can no longer log in', async ({ page, browser }) => {
  // not departed yet (also when the test is repeated)
  runSql(
    'UPDATE _users SET departedDate = ? WHERE id = ?',
    new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
    userId('leaver')
  )
  await login(page, USERS.power.username)
  await expectWelcome(page)

  await page.goto(`/#/_users/${userId('leaver')}/show`)
  await page.getByRole('button', { name: 'Depart organisation' }).click()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect
    .poll(() => userRow(USERS.leaver.username)?.departedDate ?? null)
    .not.toBeNull()

  const other = await browser.newPage()
  await login(other, USERS.leaver.username)
  await expect(errorMessage(other)).toHaveText(/User has departed organisation/)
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

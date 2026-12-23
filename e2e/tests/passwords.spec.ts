import { type Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  PASSWORD,
  auditOf,
  login,
  expectWelcome,
  querySql,
  runSql,
  userId
} from '../helpers'

const NEW_PASSWORD = 'Nw7#pLq2Xv9!'
const DAY = 24 * 60 * 60 * 1000

/** Add a user whose password is PASSWORD, copied from a seeded user. */
const addUser = (
  username: string,
  fields: Record<string, string> = {}
): number => {
  runSql(
    `INSERT INTO _users (name, username, hashed_password, is_superuser,
       departedDate, createdAt, createdBy, lockoutAttempts)
     SELECT ?, ?, hashed_password, 0, departedDate, createdAt, 1, 0
     FROM _users WHERE id = ?`,
    username,
    username,
    userId('user')
  )
  const [{ id }] = querySql<{ id: number }>(
    'SELECT id FROM _users WHERE username = ?',
    username
  )
  const now = new Date().toISOString()
  runSql(
    `INSERT INTO _users_roles (user_id, role_id, createdAt, updatedAt)
     VALUES (?, 2, ?, ?)`,
    id,
    now,
    now
  )
  for (const [field, value] of Object.entries(fields)) {
    runSql(`UPDATE _users SET ${field} = ? WHERE id = ?`, value, id)
  }
  return id
}

const nameOf = (id: number): string =>
  querySql<{ username: string }>(
    'SELECT username FROM _users WHERE id = ?',
    id
  )[0].username

const changePassword = async (
  page: Page,
  to: string,
  from = PASSWORD
): Promise<void> => {
  await page.getByRole('button', { name: 'Profile' }).click()
  await page.getByText('Change Password').click()
  await page.getByPlaceholder('Current Password').fill(from)
  await page.getByPlaceholder('New password').fill(to)
  await page.getByPlaceholder('Re-type password').fill(to)
  await page.getByRole('button', { name: 'Submit' }).click()
}

const passwordAudit = (id: number): unknown[] =>
  auditOf('_users', id)
    .filter((entry) => entry.activityType === 'CHANGE_PASSWORD')
    .map((entry) => entry.activityDetail)

test('a username can contain punctuation', async ({ page }) => {
  const username = `E2E, A&B+C#${Date.now()}`
  addUser(username)
  await login(page, username)
  await expectWelcome(page)
})

test('changing a password is audited, and only called forced if it was', async ({
  page,
  browser
}) => {
  const id = addUser(`E2E-change-${Date.now()}`)
  await login(page, nameOf(id))
  await expectWelcome(page)
  await changePassword(page, NEW_PASSWORD)
  await expect(page.getByText('Password updated!')).toBeVisible()
  expect(passwordAudit(id)).toEqual(['User Password Changed'])

  const forced = addUser(`E2E-forced-${Date.now()}`, {
    updateBefore: new Date(Date.now() + DAY).toISOString()
  })
  const other = await browser.newPage()
  await login(other, nameOf(forced))
  await expectWelcome(other)
  await changePassword(other, NEW_PASSWORD)
  await expect(other.getByText('Password updated!')).toBeVisible()
  expect(passwordAudit(forced)).toEqual([
    'User Password Changed (forced change)'
  ])
})

test('replacing an expired password is audited', async ({ page }) => {
  const id = addUser(`E2E-expired-${Date.now()}`, {
    lastUpdatedAt: new Date(Date.now() - 121 * DAY).toISOString()
  })
  await login(page, nameOf(id))
  await expect(page.getByText('Your password has expired')).toBeVisible()
  await page.getByPlaceholder('New password').fill(NEW_PASSWORD)
  await page.getByPlaceholder('Re-type password').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Submit' }).click()
  await expect(page.getByText('Password updated!')).toBeVisible()
  expect(passwordAudit(id)).toEqual(['User Password Changed (expired)'])
})

test('a temporary password cannot be kept', async ({ page }) => {
  const updateBefore = new Date(Date.now() + DAY).toISOString()
  const id = addUser(`E2E-keep-${Date.now()}`, { updateBefore })
  await login(page, nameOf(id))
  await expectWelcome(page)
  await changePassword(page, PASSWORD)
  await expect(
    page.getByText('New password must be different from the current one.')
  ).toBeVisible()
  expect(querySql('SELECT updateBefore FROM _users WHERE id = ?', id)).toEqual([
    { updateBefore }
  ])
})

test('a password can be changed once a day', async ({ page }) => {
  const tooSoon = page.getByText(
    'You can only change your password once every 24 hours.'
  )
  const second = 'Qr4!tYu8*Zs6'
  // a new user's temporary password can be replaced straight away
  const id = addUser(`E2E-daily-${Date.now()}`, {
    lastUpdatedAt: new Date().toISOString(),
    updateBefore: new Date(Date.now() + DAY).toISOString()
  })
  await login(page, nameOf(id))
  await expectWelcome(page)
  await changePassword(page, NEW_PASSWORD)
  await expect(page.getByText('Password updated!')).toBeVisible()

  await page.reload()
  await changePassword(page, second, NEW_PASSWORD)
  await expect(tooSoon).toBeVisible()
  expect(passwordAudit(id)).toHaveLength(1)

  runSql(
    'UPDATE _users SET lastUpdatedAt = ? WHERE id = ?',
    new Date(Date.now() - DAY - 60_000).toISOString(),
    id
  )
  await page.getByRole('button', { name: 'Submit' }).click()
  await expect.poll(() => passwordAudit(id)).toHaveLength(2)
})

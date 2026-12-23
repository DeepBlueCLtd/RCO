import { test, expect } from '../fixtures'
import { USERS, login } from '../helpers'

// every role can read it, so use the one with the fewest permissions
test("the user menu opens What's new", async ({ page }) => {
  await login(page, USERS.default.username)
  await expect(page.locator('#username')).toHaveCount(0)
  await page.getByRole('button', { name: 'Profile' }).click()
  await page.getByRole('button', { name: "What's new" }).click()

  await expect(page).toHaveURL(/#\/whats-new$/)
  await expect(
    page.getByRole('button', { name: 'Reset all filters' })
  ).toBeHidden()
  await expect(
    page.getByRole('heading', { name: '1.2.0 (December 2026)' })
  ).toBeVisible()
  await expect(
    page.getByRole('listitem').filter({ hasText: 'single container file' })
  ).toBeVisible()
})

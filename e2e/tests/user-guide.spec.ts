import { test, expect } from '../fixtures'
import { USERS, login } from '../helpers'

// every role can read it, so use the one with the fewest permissions
test('the user guide opens from the menu, and can be searched', async ({
  page
}) => {
  await login(page, USERS.default.username)
  await page.getByRole('menuitem', { name: 'User guide' }).click()
  await expect(page.getByRole('heading', { name: 'Using VAL' })).toBeVisible()

  // a link between pages, and a picture
  await page
    .getByRole('table')
    .getByRole('link', { name: 'Sending items out' })
    .click()
  await expect(page).toHaveURL(/#\/user-guide\/sending-items$/)
  const picture = page.getByRole('img', { name: 'The receipt note' })
  await expect(picture).toBeVisible()
  await expect
    .poll(
      async () =>
        await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)
    )
    .toBeGreaterThan(0)

  const search = page.getByLabel('Search the guide')
  await search.fill('temporary password')
  const result = page.getByRole('link', {
    name: 'Looking after users: Reset a password'
  })
  await result.click()
  await expect(page).toHaveURL(/#\/user-guide\/users\/reset-a-password$/)
  await expect(
    page.getByRole('heading', { name: 'Reset a password' })
  ).toBeInViewport()
  await expect(search).toHaveValue('')

  // Back returns to the results
  await page.goBack()
  await expect(search).toHaveValue('temporary password')
  await expect(result).toBeVisible()

  await search.fill('zebra')
  await expect(page.getByRole('status')).toContainText('Nothing found')
})

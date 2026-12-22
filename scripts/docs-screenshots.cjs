// Takes the documentation's screenshots (docs/images/) from the in-browser
// demo, so they show sample data only. See docs/gh-pages.md.
//
//   yarn build:demo && yarn preview        (in one terminal)
//   node scripts/docs-screenshots.cjs      (in another)
//
// Set DEMO_URL if the demo is not at http://localhost:4173, and
// PLAYWRIGHT_CHROMIUM_PATH to use an existing Chromium.
const path = require('node:path')
const { chromium } = require('@playwright/test')

const DEMO_URL = process.env.DEMO_URL ?? 'http://localhost:4173'
const OUT = path.join(__dirname, '..', 'docs', 'images')

const run = async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH
  })
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    locale: 'en-GB'
  })
  await page.addInitScript(() => {
    window.print = () => undefined
  })

  // Reloading the page resets the demo's data, so move by hash only
  const go = async (route) => {
    await page.evaluate((hash) => {
      window.location.hash = hash
    }, route)
    await settle()
  }
  const settle = async () => {
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)
  }
  const shoot = async (name) => {
    await page.evaluate(() => {
      window.scrollTo(0, 0)
    })
    await page.screenshot({ path: path.join(OUT, `${name}.png`) })
    console.log(`${name}.png`)
  }
  const button = (name, scope = page) =>
    scope.getByRole('button', { name, exact: true })

  await page.goto(DEMO_URL)
  await page.locator('#username').fill('demo')
  await page.locator('#password').fill('demo')
  await page.locator('button[type="submit"]').click()
  await page.getByRole('link', { name: 'New Batch' }).waitFor()
  await settle()
  await shoot('welcome')

  // Two items in the vault, free to be loaned, dispatched or destroyed
  const pickItems = async () => {
    await go('/richItem')
    for (const reference of ['12/2022/1998', '12/2022/1997'])
      await page
        .getByRole('row')
        .filter({ hasText: reference })
        .getByRole('checkbox')
        .check()
    await page.waitForTimeout(500)
  }
  await pickItems()
  await shoot('item-actions')

  // Create a dispatch and put them in it
  await go('/dispatch/create')
  await page.getByLabel('To name').fill('Example Recipient')
  await page.getByLabel('To address').click()
  await page.getByRole('option').first().click()
  await button('Save').click()
  await page.waitForURL(/dispatch\/\d+\/show/)
  const dispatchId = /dispatch\/(\d+)\/show/.exec(page.url())[1]
  await pickItems()
  await button('Dispatch').click()
  const dialog = page.locator('.MuiModal-root')
  await dialog.locator('.MuiSelect-select').click()
  await page.getByRole('option', { name: /Example Recipient/ }).click()
  await button('Dispatch', dialog).click()
  await settle()
  await go(`/dispatch/${dispatchId}/show`)
  await shoot('dispatch')
  await button('Print Receipt').click()
  await settle()
  await shoot('receipt-note')
  await button('Cancel', page.locator('.printable')).click()

  // Destruction 1 of the sample data is pending, with three items
  await go('/destruction/1/show')
  await button('Destruction Certificate').click()
  await settle()
  await shoot('destruction-certificate')
  await button('Cancel', page.locator('.printable')).click()

  // An item with some history
  await go('/richItem/2017/show')
  await shoot('item')

  await go('/audit')
  await shoot('audit')

  await browser.close()
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})

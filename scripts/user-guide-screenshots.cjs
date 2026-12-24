// Follows the user guide (docs/user-guide/) through the in-browser demo, and
// takes its pictures on the way. They show sample data only. If it stops, the
// app no longer works as the guide says: change the guide too.
// See docs/gh-pages.md.
//
//   yarn build:demo && yarn preview           (in one terminal)
//   node scripts/user-guide-screenshots.cjs   (in another)
//
// Set DEMO_URL if the demo is not at http://localhost:4173, and
// PLAYWRIGHT_CHROMIUM_PATH to use an existing Chromium.
const path = require('node:path')
const { chromium } = require('@playwright/test')

const DEMO_URL = process.env.DEMO_URL ?? 'http://localhost:4173'
const OUT = path.join(__dirname, '..', 'docs', 'user-guide', 'images')

const run = async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH,
    // for British dates in date boxes
    args: ['--lang=en-GB'],
    env: { ...process.env, LANGUAGE: 'en_GB' }
  })
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1.5,
    locale: 'en-GB'
  })
  page.setDefaultTimeout(15000)
  await page.addInitScript(() => {
    window.print = () => undefined
  })

  const settle = async () => {
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(800)
  }
  // Reloading the page resets the demo's data, so move by hash only
  const go = async (route) => {
    await page.evaluate((hash) => {
      window.location.hash = hash
    }, route)
    await settle()
  }
  const shoot = async (name) => {
    await page.screenshot({ path: path.join(OUT, `${name}.png`) })
    console.log(`${name}.png`)
  }
  const button = (name, scope = page) =>
    scope.getByRole('button', { name, exact: true })
  const enabled = async (locator, expected) => {
    await settle()
    if ((await locator.isEnabled()) !== expected)
      throw new Error(`Expected enabled=${expected}: ${locator}`)
  }
  const idFromUrl = async (resource) => {
    const pattern = new RegExp(`${resource}/(\\d+)/show`)
    await page.waitForURL(pattern)
    await settle()
    return pattern.exec(page.url())[1]
  }
  const pick = async (label, option) => {
    const box = page.getByRole('combobox', { name: label, exact: true })
    if ((await box.getAttribute('aria-expanded')) !== 'true') await box.click()
    const options = page.getByRole('option')
    await (option ? options.filter({ hasText: option }) : options)
      .first()
      .click()
  }
  const modal = page.locator('.MuiModal-root')
  const printout = page.locator('.printable')
  const print = async (name) => {
    await settle()
    if (name) await shoot(name)
    await button('Print', printout).click()
    await button('Cancel', printout).click()
    await settle()
  }

  // Signing in
  await page.goto(DEMO_URL)
  // the messages at the foot of the page would cover the buttons
  await page.addStyleTag({
    content: '.MuiSnackbar-root { visibility: hidden }'
  })
  await page.locator('#username').fill('demo')
  await page.locator('#password').fill('demo')
  await page.locator('button[type="submit"]').click()
  await page.getByRole('link', { name: 'New Batch' }).waitFor()
  await settle()
  await shoot('welcome')

  // Receiving items
  await page.getByRole('link', { name: 'New Projekt' }).click()
  await page.getByLabel('Name').fill('Harbour survey')
  await page.getByLabel('Start').fill('2026-01-01')
  await page.getByLabel('End', { exact: true }).fill('2026-12-31')
  await button('Save').click()
  await idFromUrl('project')
  await page.getByRole('link', { name: 'Add new batch' }).click()
  await settle()
  await pick('Platform', 'Platform-1')
  await page.getByLabel('Remarks').fill('Two boxes, delivered by hand')
  await settle()
  await shoot('new-batch')
  await button('Save').click()
  const batchId = await idFromUrl('batch')
  await page.getByRole('link', { name: 'Add item' }).click()
  await settle()
  await pick('Media type')
  await pick('Protective marking')
  await page.getByLabel('Consec/Sheets').fill('125/2026')
  await pick('Vault location')
  await page.getByLabel('Consec/Sheets').scrollIntoViewIfNeeded()
  await shoot('add-item')
  for (const consec of ['125/2026', '126/2026', '127/2026']) {
    const field = page.getByLabel('Consec/Sheets')
    if ((await field.inputValue()) !== consec)
      throw new Error(`Save / Clone gave ${await field.inputValue()}`)
    await page.getByRole('button', { name: /Save \/ Clone/ }).click()
    await settle()
  }

  // Working with ticked items
  const tick = async (...numbers) => {
    // leaving the list clears what was ticked
    await go('/')
    await go(`/batch/${batchId}/show`)
    for (const number of numbers)
      await page
        .getByRole('row')
        .filter({ hasText: new RegExp(`/2026/${number}(?!\\d)`) })
        .getByRole('checkbox')
        .check()
    await page.waitForTimeout(500)
  }
  await tick(1, 2)
  await shoot('ticked-items')

  // Loans
  await button('Loan').click()
  await settle()
  await pick('Holder', 'STAFF-5')
  await page.waitForTimeout(500)
  await shoot('loan')
  await button('Loan', modal).click()
  await settle()
  await tick(1)
  await enabled(button('Dispatch'), false)
  await enabled(button('Loan return'), true)
  await button('Loan return').click()
  await button('Return', modal).click()
  await settle()

  // Mustering
  await go('/_users')
  await page
    .getByRole('row')
    .filter({ hasText: /STAFF-5(?!\d)/ })
    .getByRole('checkbox')
    .check()
  await button('User Muster List').click()
  await print('user-muster-list')

  // Moving items
  await tick(1, 3)
  await button('Change Location').click()
  await modal.locator('.MuiSelect-select').click()
  await page.getByRole('option').nth(3).click()
  await button('Submit', modal).click()
  await settle()

  // Dispatch
  await go('/dispatch/create')
  await page.getByLabel('To name').fill('Example Recipient')
  await page.getByLabel('To address').click()
  await page.getByRole('option').first().click()
  await button('Save').click()
  const dispatchId = await idFromUrl('dispatch')
  await tick(1)
  await button('Dispatch').click()
  await modal.locator('.MuiSelect-select').click()
  await page.getByRole('option', { name: /Example Recipient/ }).click()
  await button('Add', modal).click()
  await settle()
  await go(`/dispatch/${dispatchId}/show`)
  await shoot('dispatch')
  const dispatchBox = page.getByRole('group', { name: 'Dispatch', exact: true })
  await enabled(button('Dispatch', dispatchBox), false)
  await button('Print Receipt').click()
  await print('receipt-note')
  await enabled(button('Dispatch', dispatchBox), true)
  await button('Dispatch', dispatchBox).click()
  await button('Confirm').click()
  await settle()
  await shoot('dispatch-sent')
  await button('Print Hastener').click()
  await print()
  await button('Receipt Note Received').click()
  await settle()

  // A dispatched item comes back
  await tick(1)
  await button('Return').click()
  await settle()

  // Destruction
  await go('/destruction/create')
  await page.getByLabel('Remarks').fill('Yearly clear-out')
  await button('Create').click()
  const destructionId = await idFromUrl('destruction')
  await tick(1, 3)
  await button('Destroy').click()
  await modal.locator('.MuiSelect-select').click()
  await page.getByRole('option', { name: /Yearly clear-out/ }).click()
  await button('Add', modal).click()
  await settle()
  await go(`/destruction/${destructionId}/show`)
  await shoot('destruction')
  const destructionBox = page.getByRole('group', {
    name: 'Destruction',
    exact: true
  })
  await enabled(button('Destroy', destructionBox), false)
  await button('Destruction Certificate').click()
  await print('destruction-certificate')
  await enabled(button('Destroy', destructionBox), true)
  await button('Destroy', destructionBox).click()
  await button('Confirm').click()
  await settle()

  // Where an item has been. The eye opens it in a new tab, which has another
  // size, so open it in this one instead
  await go(`/batch/${batchId}/show`)
  const popup = page.waitForEvent('popup')
  await page
    .getByRole('row')
    .filter({ hasText: /\/2026\/1(?!\d)/ })
    .getByRole('cell')
    .nth(1)
    .getByRole('button')
    .click()
  const tab = await popup
  // it can open before it has its address
  await tab.waitForURL(/#/)
  const itemRoute = new URL(tab.url()).hash.slice(1)
  await tab.close()
  await go(itemRoute)
  await shoot('item')

  // Finding items
  await go('/richItem')
  await page.getByRole('button', { name: 'Add filter' }).click()
  await page.waitForTimeout(500)
  await shoot('find-items')
  await page.keyboard.press('Escape')

  // Looking after users: STAFF-1 holds items in the sample data
  await go('/_users/2/show')
  await shoot('user')

  await browser.close()
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})

import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  runSql,
  seedBatch,
  seedDestruction,
  seedDispatch,
  selectItems
} from '../helpers'

// Users with only the default role can look but not change anything.
test.describe('default role is read-only', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, USERS.default.username)
    await expect(page.getByText('Recent Batches')).toBeVisible()
  })

  test('the welcome page offers no create actions', async ({ page }) => {
    for (const name of ['New Batch', 'New Dispatch']) {
      await expect(page.getByText(name, { exact: true })).toBeVisible()
      await expect(
        page.getByRole('link', { name, exact: true })
      ).toHaveAttribute('aria-disabled', 'true')
    }
  })

  test('a batch can be viewed but not edited', async ({ page }) => {
    const { batchId, itemNumbers } = seedBatch(1)
    await page.goto(`/#/batch/${batchId}/show`)
    const row = page.getByRole('row').filter({ hasText: itemNumbers[0] })
    await expect(row).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Add item' })).toHaveCount(0)

    await row.getByRole('checkbox').check()
    const toolbar = page.locator('[data-test="bulk-actions-toolbar"]')
    await expect(toolbar).toContainText('1 item selected')
    for (const name of [
      'Dispatch',
      'Destroy',
      'Change Location',
      'Loan',
      'Loan return',
      'Return'
    ]) {
      await expect(
        toolbar.getByRole('button', { name, exact: true })
      ).toBeDisabled()
    }
  })

  // the server refuses the change, but not the audit entry written before it
  test('a dispatched item cannot be returned', async ({ page }) => {
    const { batchId, itemNumbers } = seedBatch(1)
    runSql(
      'UPDATE item SET dispatchJob = ?, dispatchedDate = ? WHERE batch = ?',
      seedDispatch(`E2E-read-only-${batchId}`),
      new Date().toISOString(),
      batchId
    )
    await page.goto(`/#/batch/${batchId}/show`)
    await selectItems(page, itemNumbers)
    const toolbar = page.locator('[data-test="bulk-actions-toolbar"]')
    await expect(toolbar).toContainText('1 item selected')
    // the buttons settle once the ticked item has been read
    await page.waitForTimeout(1000)
    await expect(
      toolbar.getByRole('button', { name: 'Return', exact: true })
    ).toBeDisabled()
  })

  test('an item cannot be removed from a destruction', async ({ page }) => {
    const { batchId, itemNumbers } = seedBatch(1)
    const destructionId = seedDestruction(`E2E-read-only-${batchId}`)
    runSql(
      'UPDATE item SET destruction = ? WHERE batch = ?',
      destructionId,
      batchId
    )
    await page.goto(`/#/destruction/${destructionId}/show`)
    await selectItems(page, itemNumbers)
    const toolbar = page.locator('[data-test="bulk-actions-toolbar"]')
    await expect(toolbar).toContainText('1 item selected')
    await page.waitForTimeout(1000)
    await expect(toolbar.getByRole('button', { name: 'Remove' })).toHaveCount(0)
  })
})

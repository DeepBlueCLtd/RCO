import { type Locator, type Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import {
  USERS,
  login,
  errorMessage,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  selectItems,
  stubPrint,
  userId
} from '../helpers'

// Dispatches and destructions work alike: items are added, a document that
// lists them is printed, and then they all go.
const JOBS = [
  {
    resource: 'dispatch',
    group: 'Dispatch',
    itemField: 'dispatchJob',
    itemDate: 'dispatchedDate',
    completedAt: 'dispatchedAt',
    complete: 'Dispatch',
    print: 'Print Receipt',
    done: 'Element dispatched',
    seed: `INSERT INTO dispatch (vault, name, createdAt, createdBy, reportPrintedAt, toName, toAddress)
      VALUES ('VAULT', ?, ?, ?, ?, 'E2E Recipient', (SELECT MIN(id) FROM address))`
  },
  {
    resource: 'destruction',
    group: 'Destruction',
    itemField: 'destruction',
    itemDate: 'destructionDate',
    completedAt: 'finalisedAt',
    complete: 'Destroy',
    print: 'Destruction Certificate',
    done: 'Element destroyed',
    seed: `INSERT INTO destruction (vault, name, createdAt, createdBy, reportPrintedAt)
      VALUES ('VAULT', ?, ?, ?, ?)`
  }
]

for (const job of JOBS) {
  test.describe(job.resource, () => {
    /** A job that has been printed, holding the given items */
    const seedJob = (itemIds: number[], unique: number): number => {
      const now = new Date().toISOString()
      const name = `E2E/${unique}/${job.resource}`
      runSql(job.seed, name, now, userId('power'), now)
      const [{ id }] = querySql<{ id: number }>(
        `SELECT id FROM ${job.resource} WHERE name = ?`,
        name
      )
      itemIds.forEach((itemId) => {
        runSql(`UPDATE item SET ${job.itemField} = ? WHERE id = ?`, id, itemId)
      })
      return id
    }
    const jobRow = (
      id: number
    ): { reportPrintedAt: string | null; completedAt: string | null } =>
      querySql<{ reportPrintedAt: string | null; completedAt: string | null }>(
        `SELECT reportPrintedAt, ${job.completedAt} AS completedAt
           FROM ${job.resource} WHERE id = ?`,
        id
      )[0]
    const itemsGone = (itemIds: number[]): boolean[] =>
      querySql<{ gone: number }>(
        `SELECT ${job.itemDate} IS NOT NULL AS gone FROM item
          WHERE id IN (${itemIds.join(',')}) ORDER BY id`
      ).map(({ gone }) => gone === 1)
    const completeButton = (page: Page): Locator =>
      page
        .getByRole('group', { name: job.group, exact: true })
        .getByRole('button', { name: job.complete, exact: true })
    const open = async (page: Page, id: number): Promise<void> => {
      await login(page, USERS.power.username)
      await expectWelcome(page)
      await page.goto(`/#/${job.resource}/${id}/show`)
      await expect(completeButton(page)).toBeEnabled()
    }

    test('includes an item that arrived after the page was opened', async ({
      page
    }) => {
      const { batchId, itemIds, itemNumbers } = seedBatch(3)
      const id = seedJob(itemIds.slice(0, 2), batchId)
      await open(page, id)
      await expect(page.getByText(itemNumbers[1])).toBeVisible()

      // added by a colleague, who also printed the document again
      runSql(
        `UPDATE item SET ${job.itemField} = ? WHERE id = ?`,
        id,
        itemIds[2]
      )
      await completeButton(page).click()
      await expect(page.getByText(/Are you sure 3 items/)).toBeVisible()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect(page.getByText(job.done)).toBeVisible()
      expect(itemsGone(itemIds)).toEqual([true, true, true])
    })

    test('must be printed again after its items change', async ({
      page,
      browser
    }) => {
      test.slow()
      const { batchId, itemIds, itemNumbers } = seedBatch(2)
      const id = seedJob(itemIds.slice(0, 1), batchId)
      await stubPrint(page)
      await open(page, id)

      // a colleague adds the second item
      const colleague = await browser.newPage()
      await login(colleague, USERS.user.username)
      await expectWelcome(colleague)
      await colleague.goto(`/#/batch/${batchId}/show`)
      await selectItems(colleague, [itemNumbers[1]])
      await colleague
        .getByRole('button', { name: job.complete, exact: true })
        .click()
      const dialog = colleague.locator('.MuiModal-root')
      await dialog.locator('.MuiSelect-select').click()
      await colleague
        .getByRole('option', { name: new RegExp(`E2E/${batchId}/`) })
        .click()
      await dialog.getByRole('button', { name: job.complete }).click()
      // wait for the last of its requests before closing the page
      await expect
        .poll(() =>
          querySql(
            `SELECT id FROM item WHERE ${job.itemField} = ? ORDER BY id`,
            id
          ).map((item) => item.id)
        )
        .toEqual(itemIds)
      expect(jobRow(id).reportPrintedAt).toBeNull()
      expect(
        querySql(
          `SELECT user FROM audit WHERE resource = ? AND dataId = ?
             AND activityDetail LIKE '%must be printed again'`,
          job.resource,
          id
        )
      ).toEqual([{ user: userId('user') }])
      await colleague.close()

      // the first page still offers the button, but nothing goes
      await completeButton(page).click()
      await expect(errorMessage(page)).toHaveText(/Please print it again$/)
      await expect(completeButton(page)).toBeDisabled()
      expect(jobRow(id).completedAt).toBeNull()
      expect(itemsGone(itemIds)).toEqual([false, false])

      // print it again, and both go
      await page.getByRole('button', { name: job.print }).click()
      const document = page.locator('.printable')
      await expect(document).toContainText(itemNumbers[1])
      await document.getByRole('button', { name: 'Print' }).click()
      await document.getByRole('button', { name: 'Cancel' }).click()
      await completeButton(page).click()
      await page.getByRole('button', { name: 'Confirm' }).click()
      await expect.poll(() => itemsGone(itemIds)).toEqual([true, true])
    })

    test('must be printed again after an item is removed', async ({ page }) => {
      const { batchId, itemIds, itemNumbers } = seedBatch(2)
      const id = seedJob(itemIds, batchId)
      await open(page, id)
      await selectItems(page, [itemNumbers[0]])
      await page.getByRole('button', { name: 'Remove' }).click()
      const dialog = page.locator('.MuiModal-root')
      if (job.resource === 'destruction') {
        await dialog.getByRole('button', { name: 'Remove' }).click()
      }
      await expect.poll(() => jobRow(id).reportPrintedAt).toBeNull()
      await expect(completeButton(page)).toBeDisabled()
    })

    test('is refused with no items', async ({ page }) => {
      const { batchId } = seedBatch(1)
      const id = seedJob([], batchId)
      await open(page, id)
      await completeButton(page).click()
      await expect(errorMessage(page)).toHaveText(
        `There are no items in this ${job.resource}`
      )
      expect(jobRow(id).completedAt).toBeNull()
    })
  })
}

import { type Locator } from '@playwright/test'
import { test, expect, type Page } from '../fixtures'
import {
  USERS,
  type AuditEntry,
  auditOf,
  login,
  expectWelcome,
  querySql,
  runSql,
  seedBatch,
  seedDestruction,
  seedDispatch,
  seedVaultLocation,
  selectItems,
  stubPrint,
  userId
} from '../helpers'

// Every action that changes an item, and all the audit entries it leaves.
// Moving items is in change-location.spec.ts, and removing them from a dispatch
// in dispatch.spec.ts. Buttons are double-clicked, which must not do it twice.

type Ref = [resource: string, id: number]

/** An entry about `about` which also names `other`, by the signed-in user. */
const entry = (
  activityType: string,
  activityDetail: string | null,
  about: Ref,
  other?: Ref
): AuditEntry => ({
  user: userId('user'),
  activityType,
  resource: about[0],
  dataId: about[1],
  activityDetail,
  subjectResource: other?.[0] ?? null,
  subjectId: other?.[1] ?? null
})

/** The entries for a record are exactly these, now and once writes settle. */
const expectAudit = async (
  page: Page,
  [resource, id]: Ref,
  expected: AuditEntry[]
): Promise<void> => {
  await expect.poll(() => auditOf(resource, id)).toEqual(expected)
  // some entries are written in the background: allow time for a wrong one
  await page.waitForTimeout(1000)
  expect(auditOf(resource, id)).toEqual(expected)
}

const signIn = async (page: Page): Promise<void> => {
  await login(page, USERS.user.username)
  await expectWelcome(page)
}

const itemRow = (id: number): Record<string, unknown> =>
  querySql('SELECT * FROM item WHERE id = ?', id)[0]

const setItems = (batchId: number, column: string, value: unknown): void => {
  runSql(`UPDATE item SET ${column} = ? WHERE batch = ?`, value, batchId)
}

const dialogOf = (page: Page): Locator => page.locator('.MuiModal-root').last()

const press = async (page: Page | Locator, name: string): Promise<void> => {
  await page.getByRole('button', { name, exact: true }).click()
}

/** Click twice before the first click has finished. */
const doubleClick = async (
  page: Page | Locator,
  name: string
): Promise<void> => {
  await page.getByRole('button', { name, exact: true }).dblclick()
}

const pick = async (
  page: Page,
  label: string,
  option: string
): Promise<void> => {
  const box = page.getByRole('combobox', { name: label, exact: true })
  if ((await box.getAttribute('aria-expanded')) !== 'true') await box.click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

test.describe('adding and editing', () => {
  test('adding an item records its creation and its location', async ({
    page
  }) => {
    const { batchId } = seedBatch(0)
    const location = `E2E-add-${batchId}`
    const locationId = seedVaultLocation(location)
    await signIn(page)
    await page.goto(`/#/richItem/create?batch=${batchId}`)
    await page.getByRole('combobox', { name: 'Media type' }).click()
    await page.getByRole('option').first().click()
    await page.getByRole('combobox', { name: 'Protective marking' }).click()
    await page.getByRole('option').first().click()
    await pick(page, 'Vault location', location)
    await page.getByRole('button', { name: /Save \/ New/ }).click()

    const added = (): Array<{ id: number }> =>
      querySql('SELECT id FROM item WHERE batch = ?', batchId)
    await expect.poll(added).toHaveLength(1)
    const item: Ref = ['item', added()[0].id]
    const shelf: Ref = ['vaultLocation', locationId]
    await expectAudit(page, item, [
      entry('CREATE', null, item),
      entry('MOVED', `Moved to ${location}`, item, shelf),
      entry('MOVED', `VE2E-${batchId}/1 added`, shelf, item)
    ])
  })

  /** Open the item's form, make changes, and save them with remarks. */
  const edit = async (
    page: Page,
    itemId: number,
    change: () => Promise<void>
  ): Promise<void> => {
    await signIn(page)
    await page.goto(`/#/richItem/${itemId}`)
    await expect(
      page.getByRole('combobox', { name: 'Vault location' })
    ).not.toHaveValue('')
    await change()
    await press(page, 'Save')
    await dialogOf(page).getByLabel('Edit remarks').fill('e2e edit')
    await press(dialogOf(page), 'Save')
  }

  // the details are JSON whose values have their quotes escaped once more
  const details = (e: AuditEntry): unknown =>
    JSON.parse((e.activityDetail ?? '').replace(/\\"/g, '"'))

  const securityRelated = (itemId: number): unknown[] =>
    querySql<{ securityRelated: unknown }>(
      `SELECT securityRelated FROM audit
       WHERE resource = 'item' AND dataId = ? ORDER BY id`,
      itemId
    ).map((r) => r.securityRelated)

  test('editing an item records the previous values and the remarks', async ({
    page
  }) => {
    const { batchId, itemIds } = seedBatch(1)
    const [itemId] = itemIds
    setItems(batchId, 'remarks', 'Old remarks')
    await edit(page, itemId, async () => {
      await page.getByLabel('Remarks', { exact: true }).fill('New remarks')
    })

    await expect.poll(() => itemRow(itemId).remarks).toBe('New remarks')
    await expect.poll(() => auditOf('item', itemId)).toHaveLength(1)
    const [saved] = auditOf('item', itemId)
    expect(saved).toEqual(entry('EDIT', saved.activityDetail, ['item', itemId]))
    expect(details(saved)).toEqual({
      'Previous values': { remarks: 'Old remarks' },
      Remarks: 'e2e edit'
    })
    expect(securityRelated(itemId)).toEqual([0])
  })

  test('clearing a value is recorded too', async ({ page }) => {
    const { batchId, itemIds } = seedBatch(1)
    const [itemId] = itemIds
    setItems(batchId, 'remarks', 'Old remarks')
    await edit(page, itemId, async () => {
      await page.getByLabel('Remarks', { exact: true }).fill('')
    })

    await expect.poll(() => itemRow(itemId).remarks).toBeFalsy()
    await expect.poll(() => auditOf('item', itemId)).toHaveLength(1)
    expect(details(auditOf('item', itemId)[0])).toEqual({
      'Previous values': { remarks: 'Old remarks' },
      Remarks: 'e2e edit'
    })
  })

  test('changing the protective marking is security related', async ({
    page
  }) => {
    const { batchId, itemIds } = seedBatch(1)
    const [itemId] = itemIds
    const markings = querySql<{ id: number; name: string }>(
      'SELECT id, name FROM protectiveMarking WHERE active = 1 ORDER BY id LIMIT 2'
    )
    setItems(batchId, 'protectiveMarking', markings[0].id)
    await edit(page, itemId, async () => {
      await pick(page, 'Protective marking', markings[1].name)
    })

    await expect
      .poll(() => itemRow(itemId).protectiveMarking)
      .toBe(markings[1].id)
    await expect.poll(() => auditOf('item', itemId)).toHaveLength(1)
    expect(details(auditOf('item', itemId)[0])).toEqual({
      'Previous values': { protectiveMarking: markings[0].id },
      Remarks: 'e2e edit'
    })
    expect(securityRelated(itemId)).toEqual([1])
  })

  test('changing the location on the form is recorded as a move', async ({
    page
  }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(1)
    const item: Ref = ['item', itemIds[0]]
    const names = ['from', 'to'].map((s) => `E2E-edit-${batchId}-${s}`)
    const [from, to] = names.map(
      (name): Ref => ['vaultLocation', seedVaultLocation(name)]
    )
    setItems(batchId, 'vaultLocation', from[1])
    await edit(page, itemIds[0], async () => {
      await pick(page, 'Vault location', names[1])
    })

    await expect.poll(() => itemRow(itemIds[0]).vaultLocation).toBe(to[1])
    await expect
      .poll(() => auditOf(...item).filter((e) => e.activityType === 'MOVED'))
      .toEqual([
        entry('MOVED', `Moved to ${names[1]}`, item, to),
        entry(
          'MOVED',
          `Removed from ${names[0]} Remarks: e2e edit`,
          item,
          from
        ),
        entry('MOVED', `V${itemNumbers[0]} removed`, from, item),
        entry('MOVED', `V${itemNumbers[0]} added`, to, item)
      ])
  })
})

test.describe('loans', () => {
  test('a loan is recorded against the items and the holder', async ({
    page
  }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(3)
    const holder: Ref = ['_users', userId('other')]
    await signIn(page)
    await page.goto(`/#/batch/${batchId}/show`)
    await selectItems(page, itemNumbers.slice(0, 2))
    await press(page, 'Loan')
    await dialogOf(page).getByLabel('Holder').fill(USERS.other.username)
    await page.getByRole('option', { name: USERS.other.username }).click()
    await doubleClick(dialogOf(page), 'Loan')

    for (const id of itemIds.slice(0, 2)) {
      const item: Ref = ['item', id]
      await expectAudit(page, item, [
        entry('LOAN', 'Item loaned', holder, item),
        entry('LOAN', 'Item loaned', item, holder)
      ])
    }
    // the third item wasn't ticked
    expect(auditOf('item', itemIds[2])).toEqual([])
  })

  test('a return names the person who held each item', async ({ page }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(2)
    const holders = [userId('other'), userId('power')]
    itemIds.forEach((id, i) => {
      runSql(
        'UPDATE item SET loanedTo = ?, loanedDate = ? WHERE id = ?',
        holders[i],
        new Date().toISOString(),
        id
      )
    })
    await signIn(page)
    await page.goto(`/#/batch/${batchId}/show`)
    await selectItems(page, itemNumbers)
    await press(page, 'Loan return')
    await doubleClick(dialogOf(page), 'Return')

    for (const [i, id] of itemIds.entries()) {
      const item: Ref = ['item', id]
      const holder: Ref = ['_users', holders[i]]
      await expectAudit(page, item, [
        entry('VAUL', 'Item returned', holder, item),
        entry('VAUL', 'Item returned', item, holder)
      ])
    }
  })
})

test.describe('dispatch', () => {
  test('adding items to a dispatch, then sending it', async ({ page }) => {
    test.slow()
    const { batchId, itemIds, itemNumbers } = seedBatch(2)
    const dispatchId = seedDispatch(`E2E-audit-${batchId}`)
    const dispatch: Ref = ['dispatch', dispatchId]
    const items = itemIds.map((id): Ref => ['item', id])
    await stubPrint(page)
    await signIn(page)
    await page.goto(`/#/batch/${batchId}/show`)
    await selectItems(page, itemNumbers)
    await press(page, 'Dispatch')
    await dialogOf(page).locator('.MuiSelect-select').click()
    await page
      .getByRole('option', { name: `E2E-audit-${batchId}-E2E`, exact: true })
      .click()
    await doubleClick(dialogOf(page), 'Add')

    const detail = 'Item added to dispatch'
    const added = (item: Ref): AuditEntry[] => [
      entry('EDIT', detail, dispatch, item),
      entry('EDIT', detail, item, dispatch)
    ]
    for (const item of items) await expectAudit(page, item, added(item))

    runSql(
      'UPDATE dispatch SET reportPrintedAt = ? WHERE id = ?',
      new Date().toISOString(),
      dispatchId
    )
    await page.goto(`/#/dispatch/${dispatchId}/show`)
    for (const itemNumber of itemNumbers) {
      await expect(
        page.getByRole('row').filter({ hasText: itemNumber })
      ).toBeVisible()
    }
    await press(
      page.getByRole('group', { name: 'Dispatch', exact: true }),
      'Dispatch'
    )
    await doubleClick(page, 'Confirm')

    for (const item of items) {
      await expectAudit(page, item, [
        ...added(item),
        entry('SENT', 'Dispatch Sent', item, dispatch)
      ])
    }
    expect(
      auditOf(...dispatch).filter(
        (e) => e.resource === 'dispatch' && e.activityType === 'SENT'
      )
    ).toEqual([entry('SENT', 'Dispatch Sent', dispatch)])

    // both steps are in the history on the item's page, but not an edit
    runSql(
      `INSERT INTO audit (user, resource, dataId, activityType, dateTime, label,
         activityDetail, securityRelated)
       VALUES (1, 'item', ?, 'EDIT', ?, 'EDIT', 'E2E old remarks', 0)`,
      itemIds[0],
      new Date().toISOString()
    )
    await page.goto(`/#/richItem/${itemIds[0]}/show`)
    const history = page.getByRole('group', { name: 'History', exact: true })
    await expect(
      history.getByRole('row').filter({ hasText: 'Dispatch Sent' })
    ).toContainText(`E2E-audit-${batchId}`)
    await expect(
      history.getByRole('row').filter({ hasText: 'Item added to dispatch' })
    ).toContainText(`E2E-audit-${batchId}`)
    await expect(history.getByText('E2E old remarks')).toHaveCount(0)
  })

  test('a dispatched item that comes back is recorded against its dispatch', async ({
    page
  }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(3)
    const dispatchId = seedDispatch(`E2E-return-${batchId}`)
    setItems(batchId, 'dispatchJob', dispatchId)
    setItems(batchId, 'dispatchedDate', new Date().toISOString())
    await signIn(page)
    await page.goto(`/#/batch/${batchId}/show`)
    await selectItems(page, itemNumbers)
    await doubleClick(page, 'Return')

    await expect
      .poll(() => itemIds.map((id) => itemRow(id).dispatchJob))
      .toEqual([null, null, null])
    const dispatch: Ref = ['dispatch', dispatchId]
    for (const id of itemIds) {
      const item: Ref = ['item', id]
      await expectAudit(page, item, [
        entry('VAUL', 'Item returned', dispatch, item),
        entry('VAUL', 'Dispatched Item returned', item, dispatch)
      ])
    }
  })
})

test.describe('destruction', () => {
  test('adding items to a destruction, then removing one', async ({ page }) => {
    test.slow()
    const { batchId, itemIds, itemNumbers } = seedBatch(2)
    const name = `E2E-audit-${batchId}`
    const destruction: Ref = ['destruction', seedDestruction(name)]
    const items = itemIds.map((id): Ref => ['item', id])
    await signIn(page)
    await page.goto(`/#/batch/${batchId}/show`)
    await selectItems(page, itemNumbers)
    await press(page, 'Destroy')
    await dialogOf(page).locator('.MuiSelect-select').click()
    await page.getByRole('option', { name: new RegExp(`${name} `) }).click()
    await doubleClick(dialogOf(page), 'Add')

    const detail = 'Item added to destruction'
    const added = (item: Ref): AuditEntry[] => [
      entry('EDIT', detail, destruction, item),
      entry('EDIT', detail, item, destruction)
    ]
    for (const item of items) await expectAudit(page, item, added(item))

    await page.goto(`/#/destruction/${destruction[1]}/show`)
    await selectItems(page, [itemNumbers[0]])
    await press(page, 'Remove')
    await doubleClick(dialogOf(page), 'Remove')

    const removed = 'Remove item from destruction'
    const [there, back] = added(items[0])
    await expectAudit(page, items[0], [
      there,
      entry('EDIT', removed, destruction, items[0]),
      back,
      entry('EDIT', removed, items[0], destruction)
    ])
    await expectAudit(page, items[1], added(items[1]))
  })

  test("editing a destruction's remarks is recorded, and only if they change", async ({
    page
  }) => {
    const destruction: Ref = [
      'destruction',
      seedDestruction(`E2E-edit-${Date.now()}`)
    ]
    const id = destruction[1]
    runSql('UPDATE destruction SET remarks = ? WHERE id = ?', 'Old', id)
    const save = async (remarks: string): Promise<void> => {
      await page.goto(`/#/destruction/${id}`)
      await page.getByLabel('Remarks').fill(remarks)
      await press(page, 'Save')
      await expect(page).toHaveURL(new RegExp(`/destruction/${id}/show`))
    }
    await signIn(page)
    await save('Old')
    await expectAudit(page, destruction, [])
    await save('New')
    await expectAudit(page, destruction, [
      entry('EDIT', 'Old Remarks: (Old), New Remarks: (New)', destruction)
    ])
  })

  test('destroying items is recorded against them and the destruction', async ({
    page
  }) => {
    const { batchId, itemIds, itemNumbers } = seedBatch(2)
    const destruction: Ref = [
      'destruction',
      seedDestruction(`E2E-destroy-${batchId}`)
    ]
    const items = itemIds.map((id): Ref => ['item', id])
    setItems(batchId, 'destruction', destruction[1])
    runSql(
      'UPDATE destruction SET reportPrintedAt = ? WHERE id = ?',
      new Date().toISOString(),
      destruction[1]
    )
    await signIn(page)
    await page.goto(`/#/destruction/${destruction[1]}/show`)
    for (const itemNumber of itemNumbers) {
      await expect(
        page.getByRole('row').filter({ hasText: itemNumber })
      ).toBeVisible()
    }
    await press(
      page.getByRole('group', { name: 'Destruction', exact: true }),
      'Destroy'
    )
    await doubleClick(page, 'Confirm')

    const destroyed = (about: Ref, other?: Ref): AuditEntry =>
      entry('DEST', 'Destroyed', about, other)
    for (const item of items) {
      await expectAudit(page, item, [destroyed(item, destruction)])
    }
    // the destruction's own entry is about all of its items, so it names none
    await expectAudit(page, destruction, [
      destroyed(destruction),
      ...items.map((item) => destroyed(item, destruction))
    ])
  })
})

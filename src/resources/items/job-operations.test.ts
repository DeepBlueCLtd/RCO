import {
  getItemsToComplete,
  prepareToChangeItems,
  type JobDataProvider
} from './job-operations'
import { R_DESTRUCTION, R_DISPATCH, R_ITEMS } from '../../constants'

const provider = (
  job: Record<string, unknown>,
  items: Array<{ id: number }> = [],
  total = items.length
): jest.Mocked<JobDataProvider> => ({
  getOne: jest.fn().mockResolvedValue({ data: { id: 5, ...job } }),
  getList: jest.fn().mockResolvedValue({ data: items, total }),
  updateMany: jest.fn().mockResolvedValue({})
})

const printed = { reportPrintedAt: '2026-01-01T00:00:00.000Z' }

describe('prepareToChangeItems', () => {
  it('requires a printed document to be printed again, and audits that', async () => {
    const dataProvider = provider({ ...printed, dispatchedAt: null })
    const audit = jest.fn()
    expect(
      await prepareToChangeItems(R_DISPATCH, 5, dataProvider, audit, jest.fn())
    ).toBe(true)
    expect(dataProvider.updateMany).toHaveBeenCalledWith(R_DISPATCH, {
      ids: [5],
      data: { reportPrintedAt: null }
    })
    expect(audit).toHaveBeenCalledTimes(1)
    expect(audit.mock.calls[0][0]).toMatchObject({
      resource: R_DISPATCH,
      dataId: 5
    })
  })

  it('changes nothing if the document has not been printed', async () => {
    const dataProvider = provider({ reportPrintedAt: null })
    const audit = jest.fn()
    expect(
      await prepareToChangeItems(R_DISPATCH, 5, dataProvider, audit, jest.fn())
    ).toBe(true)
    expect(dataProvider.updateMany).not.toHaveBeenCalled()
    expect(audit).not.toHaveBeenCalled()
  })

  it('refuses once the job is complete', async () => {
    const dataProvider = provider({ ...printed, finalisedAt: '2026-01-02' })
    const notify = jest.fn()
    expect(
      await prepareToChangeItems(
        R_DESTRUCTION,
        5,
        dataProvider,
        jest.fn(),
        notify
      )
    ).toBe(false)
    expect(dataProvider.updateMany).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith(
      'This destruction has already been finalised',
      { type: 'error' }
    )
  })
})

describe('getItemsToComplete', () => {
  it('returns the items that the server has now', async () => {
    // mock mode stores the string 'null'
    const dataProvider = provider({ ...printed, dispatchedAt: 'null' }, [
      { id: 1 },
      { id: 2 }
    ])
    const items = await getItemsToComplete(
      R_DISPATCH,
      5,
      dataProvider,
      jest.fn()
    )
    expect(items?.map(({ id }) => id)).toEqual([1, 2])
    expect(dataProvider.getList).toHaveBeenCalledWith(
      R_ITEMS,
      expect.objectContaining({ filter: { dispatchJob: 5 } })
    )
  })

  it.each([
    [
      'already complete',
      { ...printed, finalisedAt: '2026-01-02' },
      1,
      /already been finalised/
    ],
    ['empty', printed, 0, /no items/],
    ['too large', printed, 1001, /at most 1000/],
    ['changed since printing', { reportPrintedAt: null }, 1, /print it again/]
  ])('refuses a destruction that is %s', async (_, job, total, message) => {
    const notify = jest.fn()
    const dataProvider = provider(job, total === 0 ? [] : [{ id: 1 }], total)
    expect(
      await getItemsToComplete(R_DESTRUCTION, 5, dataProvider, notify)
    ).toBeUndefined()
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(message), {
      type: 'error'
    })
  })
})

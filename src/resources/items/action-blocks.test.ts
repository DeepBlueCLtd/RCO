import { whyBlocked, type ItemAction } from './action-blocks'

const free = {
  loanedTo: undefined,
  destruction: undefined,
  dispatchJob: undefined,
  dispatchedDate: undefined
}
const onLoan = { ...free, loanedTo: 1 }
const sent = { ...free, dispatchJob: 1, dispatchedDate: '2026-01-01' }
const pendingDispatch = { ...free, dispatchJob: 1 }
const inDestruction = { ...free, destruction: 1 }

const allowed = (items: Array<typeof free>): ItemAction[] =>
  (
    [
      'dispatch',
      'destroy',
      'location',
      'loan',
      'loanReturn',
      'itemReturn'
    ] as const
  ).filter(
    (action) =>
      whyBlocked(action, items.length, items as never, true) === undefined
  )

describe('whyBlocked', () => {
  it.each([
    ['in the vault', [free], ['dispatch', 'destroy', 'location', 'loan']],
    ['on loan', [onLoan], ['loanReturn']],
    ['sent', [sent], ['itemReturn']],
    ['waiting to be sent', [pendingDispatch], []],
    ['in a destruction', [inDestruction], []],
    ['a mixture', [free, onLoan], []]
  ])('says what can be done with items that are %s', (_, items, actions) => {
    expect(allowed(items as Array<typeof free>)).toEqual(actions)
  })

  it('gives the reason', () => {
    const why = (
      items: unknown[] | undefined,
      ticked = 1,
      write = true
    ): string | undefined => whyBlocked('loan', ticked, items as never, write)
    expect(why([], 0)).toBe('Tick some items first')
    expect(why([free], 1, false)).toBe('Your role can\'t change items')
    expect(why([onLoan])).toBe('A ticked item is on loan')
    expect(why([sent])).toBe('A ticked item is in a dispatch')
    expect(why([inDestruction])).toBe('A ticked item is in a destruction')
    expect(why(undefined)).toBe('Reading the items')
  })
})

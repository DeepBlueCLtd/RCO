import { findSentItems } from './sent-items'

describe('findSentItems', () => {
  it('lists what the log has, including items that came back', () => {
    expect(findSentItems([1, 2, 3], [1])).toEqual({
      ids: [1, 2, 3],
      log: 'complete'
    })
  })

  it('counts an item with two entries once', () => {
    expect(findSentItems([1, 1, 2], [2])).toEqual({
      ids: [1, 2],
      log: 'complete'
    })
  })

  it('adds the items that the log lacks, as after issue 1137', () => {
    const all = Array.from({ length: 69 }, (_, index) => 256 + index)
    const { ids, log } = findSentItems(all.slice(-25), all)
    expect(ids).toHaveLength(69)
    expect(log).toBe('partial')
  })

  it('falls back to the items that still name the dispatch', () => {
    expect(findSentItems([], [4, 5])).toEqual({ ids: [4, 5], log: 'empty' })
    expect(findSentItems([null], [])).toEqual({ ids: [], log: 'empty' })
  })
})

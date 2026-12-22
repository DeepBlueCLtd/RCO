import { describe, it, expect } from '@jest/globals'
import { toItemSearch, toSoulFilters } from '../soul-filters'

// the builder used before: JSON with braces, spaces and quotes stripped
const previous = (filter: Record<string, unknown>): string =>
  JSON.stringify(filter).replace(/[{} ""]/g, '')

describe('toSoulFilters', () => {
  it('keeps spaces in values', () => {
    expect(toSoulFilters({ name: 'Big Box' })).toBe('name:Big Box')
    expect(toSoulFilters({ createdAt__gte: '2024-01-01 10:00:00' })).toBe(
      'createdAt__gte:2024-01-01 10:00:00'
    )
  })

  it('keeps spaces inside list values', () => {
    expect(toSoulFilters({ name: ['Big Box', 'Crate'] })).toBe(
      'name:[Big Box,Crate]'
    )
  })

  it('matches the previous builder for values without spaces', () => {
    const cases: Array<Record<string, unknown>> = [
      {},
      { batch: '12' },
      { batch: 12, mediaType__neq: 3 },
      { id: [1, 2, 3] },
      { name: ['a', 'b'] },
      { loanedTo__null: '', batch__notnull: '' },
      { active: 1 },
      { createdAt__gte: '2024-01-01T10:00:00.000Z' },
      { batch: undefined, active: 1 }
    ]
    for (const filter of cases) {
      expect(toSoulFilters(filter)).toBe(previous(filter))
    }
  })

  it('quotes text that soul would read as syntax', () => {
    expect(toSoulFilters({ remarks__contains: 'a, b' })).toBe(
      'remarks__contains:"a, b"'
    )
    expect(toSoulFilters({ remarks: 'say "hi", ok' })).toBe(
      'remarks:"say ""hi"", ok"'
    )
    expect(toSoulFilters({ remarks: '"quoted"' })).toBe('remarks:"""quoted"""')
    expect(toSoulFilters({ remarks: '[draft]' })).toBe('remarks:"[draft]"')
    expect(toSoulFilters({ name: ['a, b', 'c'] })).toBe('name:["a, b",c]')
  })

  it('leaves colons and inner quotes alone', () => {
    expect(toSoulFilters({ remarks: '12" disk: old' })).toBe(
      'remarks:12" disk: old'
    )
  })
})

describe('toItemSearch', () => {
  it.each([
    ['V12/2022/1', '12/2022/1'],
    ['v12/2022', '12/2022'],
    ['VV/12/2022/1', 'V/12/2022/1'],
    [' L2/24 ', '2/24']
  ])('drops the vault letter from %s', (typed, search) => {
    expect(toItemSearch(typed)).toBe(search)
  })

  it.each(['12/2022/1', 'V/12/2022/1', 'V12', 'dept-5', 'quick brown fox'])(
    'leaves %s alone',
    (typed) => {
      expect(toItemSearch(typed)).toBe(typed)
    }
  )
})

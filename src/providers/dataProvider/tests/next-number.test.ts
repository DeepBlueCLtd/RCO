import { describe, expect, it } from '@jest/globals'
import { nextNumber } from '../dataprovider-utils'

interface Row {
  id: number
  createdAt: string
  number?: number
}

const at = (seconds: number): string =>
  new Date(Date.UTC(2026, 5, 1, 12, 0, seconds)).toISOString()

const next = (rows: Row[], id: number): number =>
  nextNumber(rows, id, ({ number }) => number)

describe('nextNumber', () => {
  it('starts at 1', () => {
    expect(next([{ id: 5, createdAt: at(0) }], 5)).toBe(1)
  })

  it('follows the greatest number, not the newest', () => {
    const rows = [
      { id: 1, createdAt: at(0), number: 7 },
      { id: 2, createdAt: at(1), number: 3 },
      { id: 3, createdAt: at(2) }
    ]
    expect(next(rows, 3)).toBe(8)
  })

  it('gives different numbers to records saved at the same moment', () => {
    const rows = [
      { id: 1, createdAt: at(0), number: 7 },
      { id: 2, createdAt: at(1) },
      { id: 3, createdAt: at(1) }
    ]
    expect([next(rows, 2), next(rows, 3)]).toEqual([8, 9])
  })

  it('leaves out a record that never got its number', () => {
    const rows = [
      { id: 1, createdAt: at(0), number: 7 },
      { id: 2, createdAt: at(0) },
      { id: 3, createdAt: at(61) }
    ]
    expect(next(rows, 3)).toBe(8)
  })

  it('ignores a number the record already has', () => {
    expect(next([{ id: 1, createdAt: at(0), number: 4 }], 1)).toBe(1)
  })
})

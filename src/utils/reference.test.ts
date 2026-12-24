import type { DataProvider } from 'react-admin'
import { batchReference, getItemReferences, itemReference } from './reference'

describe('references', () => {
  it('puts the first letter of the vault in front of the number', () => {
    expect(batchReference({ vault: 'VAULT', batchNumber: '7/2023' })).toBe(
      'V7/2023'
    )
    expect(itemReference({ vault: 'LEGACY', itemNumber: '2/24' })).toBe('L2/24')
  })

  it('leaves out a vault that is not known, or not loaded yet', () => {
    expect(batchReference({ batchNumber: '7/2023' } as unknown as Batch)).toBe(
      '7/2023'
    )
    expect(itemReference(undefined)).toBe('')
  })

  it('finds the vault of an item in its batch, reading each batch once', async () => {
    const getMany = jest.fn(async (_: string, _params: { ids: number[] }) => ({
      data: [
        { id: 1, vault: 'VAULT' },
        { id: 2, vault: 'LEGACY' }
      ]
    }))
    const references = await getItemReferences(
      { getMany } as unknown as DataProvider,
      [
        { id: 10, batch: 1, itemNumber: '1/2026/1' },
        { id: 11, batch: 2, itemNumber: '2/2026/1' },
        { id: 12, batch: 1, itemNumber: '1/2026/2' }
      ]
    )
    expect(references).toEqual({
      10: 'V1/2026/1',
      11: 'L2/2026/1',
      12: 'V1/2026/2'
    })
    expect(getMany).toHaveBeenCalledTimes(1)
    expect(getMany).toHaveBeenCalledWith('batch', { ids: [1, 2] })
  })
})

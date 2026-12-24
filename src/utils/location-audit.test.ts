import type { DataProvider } from 'react-admin'
import type { AuditData } from './audit'
import { auditMoves } from './location-audit'

const locations = [
  { id: 1, name: 'Shelf 1' },
  { id: 2, name: 'Shelf 2' }
]

const move = async (
  item: Partial<Item>,
  options?: Parameters<typeof auditMoves>[4]
): Promise<string[]> => {
  const entries: string[] = []
  await auditMoves(
    {
      getMany: async (resource: string, { ids }: { ids: number[] }) => ({
        data:
          resource === 'batch'
            ? [{ id: 5, vault: 'VAULT' }]
            : locations.filter(({ id }) => ids.includes(id))
      })
    } as unknown as DataProvider,
    async (data: AuditData) => {
      entries.push(`${data.resource} ${data.dataId}: ${data.activityDetail}`)
    },
    [{ id: 9, batch: 5, itemNumber: '1/2026/9', ...item } as unknown as Item],
    2,
    options
  )
  return entries
}

describe('auditMoves', () => {
  it('audits the item and both locations, with the remarks', async () => {
    expect(await move({ vaultLocation: 1 }, { editRemarks: 'Why' })).toEqual([
      'item 9: Removed from Shelf 1 Remarks: Why',
      'vaultLocation 1: V1/2026/9 removed',
      'item 9: Moved to Shelf 2',
      'vaultLocation 2: V1/2026/9 added'
    ])
  })

  it('writes nothing for an item already in the location', async () => {
    expect(await move({ vaultLocation: 2 })).toEqual([])
  })

  it('audits only the arrival of a new item', async () => {
    expect(await move({ vaultLocation: 2 }, { isNew: true })).toEqual([
      'item 9: Moved to Shelf 2',
      'vaultLocation 2: V1/2026/9 added'
    ])
  })
})

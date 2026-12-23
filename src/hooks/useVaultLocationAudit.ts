import { useDataProvider } from 'react-admin'
import * as constants from '../constants'
import { auditMoves } from '../utils/location-audit'
import useAudit from './useAudit'

type UseVaultLocationAudit = (
  vaultLocationId: number,
  itemIds: number[],
  options?: { isNew?: boolean; editRemarks?: string }
) => Promise<void>

/**
 * Audits a change of location that the data provider can't: many items at
 * once, or items just created. Editing one item is audited by ItemLifeCycle.
 */
export default function useVaultLocationAudit(): UseVaultLocationAudit {
  const audit = useAudit()
  const dataProvider = useDataProvider()

  return async (vaultLocationId, itemIds, options) => {
    if (itemIds.length === 0) return
    // read by id: ticked items can be on another page of the list
    const { data } = await dataProvider.getMany<Item>(constants.R_ITEMS, {
      ids: itemIds
    })
    await auditMoves(dataProvider, audit, data, vaultLocationId, options)
  }
}

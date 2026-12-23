import { AuditType } from '../utils/activity-types'
import useAudit from './useAudit'
import * as constants from '../constants'
import { useContext } from 'react'
import { ListContext, useDataProvider } from 'react-admin'
import type { AuditData } from '../utils/audit'

type UseVaultLocationAudit = (
  vaultLocationId: number,
  itemId?: number,
  editRemarks?: string
) => Promise<void>

export default function useVaultLocationAudit(): UseVaultLocationAudit {
  const audit = useAudit()
  const dataProvider = useDataProvider()
  // also used by the item form, which has no list (react-admin 5 throws
  // from useListContext there)
  const list = useContext(ListContext)
  const ids: number[] = list?.selectedIds ?? []

  /** The items to audit: one just saved, or the ticked ones that will move. */
  const getMovedItems = async (
    vaultLocationId: number,
    savedId?: number
  ): Promise<Record<Item['id'], Item>> => {
    // read by id: ticked items can be on another page of the list
    const { data } = await dataProvider.getMany<Item>(constants.R_ITEMS, {
      ids: savedId ? [savedId] : ids
    })
    const items: Record<Item['id'], Item> = {}
    data.forEach((item) => {
      if (savedId ?? item.vaultLocation !== vaultLocationId) {
        items[item.id] = item
      }
    })
    return items
  }

  const getVLocationByIds = async (
    ids: number[]
  ): Promise<Record<VaultLocation['id'], VaultLocation>> => {
    const { data = [] } = await dataProvider.getMany<VaultLocation>(
      constants.R_VAULT_LOCATION,
      {
        ids
      }
    )
    const vaultLocations: Record<VaultLocation['id'], VaultLocation> = {}
    data.forEach((vl: VaultLocation) => {
      const { id } = vl
      vaultLocations[id] = vl
    })
    return vaultLocations
  }

  const auditLocations = async (
    vaultLocationId: number,
    id?: number,
    editRemarks?: string
  ): Promise<void> => {
    if (!id && ids.length === 0) return
    const { data: vaultLocation } = await dataProvider.getOne<VaultLocation>(
      constants.R_VAULT_LOCATION,
      {
        id: vaultLocationId
      }
    )

    const selectedItems = await getMovedItems(vaultLocationId, id)
    const movedIds = Object.keys(selectedItems).map(Number)
    if (movedIds.length === 0) return

    const selectedVIds = movedIds
      .map((itemId) => selectedItems[itemId].vaultLocation)
      .filter((id): id is number => id !== null)

    const vaultLocations = await getVLocationByIds(selectedVIds)

    const auditData = {
      activityType: AuditType.MOVED,
      securityRelated: false,
      subjectId: null,
      subjectResource: null
    }

    const allAudits = async (itemId: number): Promise<any> => {
      const itemRef = selectedItems[itemId]?.itemNumber
      const itemAudit: AuditData = {
        ...auditData,
        resource: constants.R_ITEMS,
        dataId: itemId,
        activityDetail: null,
        subjectId: vaultLocationId,
        subjectResource: constants.R_VAULT_LOCATION
        // TODO: TAHA - we should includeh the VAULT LOCATION id and R_VAULT_LOCATIONS for this.
      }
      const audits: AuditData[] = []

      const selectedItmeId = selectedItems[itemId]?.vaultLocation

      const removedFromLocation =
        selectedItmeId && vaultLocations?.[selectedItmeId]?.name

      // log removal first
      if (!id) {
        // TODO: TAHA - for `itemAudit` the subject should be the OLD vault lcoation, and for
        // TODO: `auditData` the subject should be the item

        audits.push(
          ...[
            {
              ...itemAudit,
              activityDetail: `Removed from ${
                removedFromLocation ?? 'Unknown Location'
              } ${editRemarks !== undefined ? `Remarks: ${editRemarks}` : ''}`,
              subjectId: selectedItems[itemId]?.vaultLocation,
              subjectResource: constants.R_VAULT_LOCATION
            },
            {
              ...auditData,
              activityDetail: `${itemRef} removed`,
              resource: constants.R_VAULT_LOCATION,
              dataId: selectedItems[itemId]?.vaultLocation,
              subjectResource: constants.R_ITEMS,
              subjectId: itemId
            }
          ]
        )
      }
      // now log putting in new locaiton
      // TODO: TAHA - for `itemAudit` the subject should be the NEW vault lcoation, and for
      // TODO: `auditData` the subject should be the item
      audits.push(
        ...[
          {
            ...itemAudit,
            activityDetail: `Moved to ${vaultLocation?.name}`,
            subjectId: vaultLocation?.id,
            subjectResource: constants.R_VAULT_LOCATION
          },
          {
            ...auditData,
            activityDetail: `${itemRef} added`,
            resource: constants.R_VAULT_LOCATION,
            dataId: vaultLocationId,
            subjectId: itemId,
            subjectResource: constants.R_ITEMS
          }
        ]
      )

      return audits.map(async (auditData) => {
        if (auditData) {
          await audit(auditData)
        }
      })
    }
    const promises = movedIds.map(allAudits)
    await Promise.all(promises)
  }

  return auditLocations
}

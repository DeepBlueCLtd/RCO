import type { DataProvider } from 'react-admin'
import * as constants from '../constants'
import { getItemReferences } from './reference'
import { AuditType } from './activity-types'
import type { AuditData } from './audit'

interface Options {
  // the items have just been created, so they left no location
  isNew?: boolean
  editRemarks?: string
}

/**
 * Audits items arriving in a vault location: against each item, the location
 * it left and the one it moved to. The items must hold their old location,
 * unless they are new. Items already in the location are skipped.
 */
export const auditMoves = async (
  dataProvider: DataProvider,
  audit: (data: AuditData) => Promise<void>,
  items: Item[],
  vaultLocationId: number,
  { isNew = false, editRemarks }: Options = {}
): Promise<void> => {
  const moved = isNew
    ? items
    : items.filter((item) => item.vaultLocation !== vaultLocationId)
  if (moved.length === 0) return

  const locationIds = new Set([vaultLocationId])
  moved.forEach(({ vaultLocation }) => {
    if (vaultLocation) locationIds.add(vaultLocation)
  })
  const { data: locations } = await dataProvider.getMany<VaultLocation>(
    constants.R_VAULT_LOCATION,
    { ids: [...locationIds] }
  )
  const nameOf = (id: number | null | undefined): string | undefined =>
    locations.find((location) => location.id === id)?.name

  const references = await getItemReferences(dataProvider, moved)

  await Promise.all(
    moved.map(async ({ id, vaultLocation }) => {
      const auditBothWays = async (
        locationId: number | null,
        itemDetail: string,
        locationDetail: string
      ): Promise<void> => {
        const common = {
          activityType: AuditType.MOVED,
          securityRelated: false
        }
        await audit({
          ...common,
          resource: constants.R_ITEMS,
          dataId: id,
          activityDetail: itemDetail,
          subjectId: locationId,
          subjectResource: constants.R_VAULT_LOCATION
        })
        await audit({
          ...common,
          resource: constants.R_VAULT_LOCATION,
          dataId: locationId,
          activityDetail: locationDetail,
          subjectId: id,
          subjectResource: constants.R_ITEMS
        })
      }

      if (!isNew) {
        const from = nameOf(vaultLocation) ?? 'Unknown Location'
        const remarks = editRemarks ? ` Remarks: ${editRemarks}` : ''
        await auditBothWays(
          vaultLocation ?? null,
          `Removed from ${from}${remarks}`,
          `${references[id]} removed`
        )
      }
      await auditBothWays(
        vaultLocationId,
        `Moved to ${nameOf(vaultLocationId)}`,
        `${references[id]} added`
      )
    })
  )
}

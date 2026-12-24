import { useMemo } from 'react'
import { type Identifier, useGetMany, useListContext } from 'react-admin'
import * as constants from '../constants'

interface UseItemList {
  users: Record<Identifier, _Users>
  vaultLocations: Record<Identifier, VaultLocation>
}

const idsOf = (
  items: Item[] | undefined,
  source: 'loanedTo' | 'vaultLocation'
): number[] => [
  ...new Set(
    items?.map((item) => item[source]).filter((id): id is number => Boolean(id))
  )
]

/** The people and places that the items of the current list name, by id. */
export default function useItemList(): UseItemList {
  const { data } = useListContext<Item>()

  const userIds = useMemo(() => idsOf(data, 'loanedTo'), [data])
  const locationIds = useMemo(() => idsOf(data, 'vaultLocation'), [data])

  // with no ids, the server would send the whole table
  const { data: users } = useGetMany<_Users>(
    constants.R_USERS,
    { ids: userIds },
    { enabled: userIds.length > 0 }
  )
  const { data: vaultLocations } = useGetMany<VaultLocation>(
    constants.R_VAULT_LOCATION,
    { ids: locationIds },
    { enabled: locationIds.length > 0 }
  )

  return {
    users: useMemo(
      () => Object.fromEntries((users ?? []).map((user) => [user.id, user])),
      [users]
    ),
    vaultLocations: useMemo(
      () =>
        Object.fromEntries(
          (vaultLocations ?? []).map((location) => [location.id, location])
        ),
      [vaultLocations]
    )
  }
}

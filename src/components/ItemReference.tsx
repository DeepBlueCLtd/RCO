import type React from 'react'
import { useGetOne } from 'react-admin'
import * as constants from '../constants'
import { withVaultLetter } from '../utils/reference'

/** The reference of an item that doesn't say which vault it is in. */
export default function ItemReference({
  item
}: {
  item: Item
}): React.ReactElement {
  const { data: batch } = useGetOne<Batch>(
    constants.R_BATCHES,
    { id: item.batch },
    { enabled: Boolean(item.batch) }
  )
  return <>{withVaultLetter(batch?.vault, item.itemNumber)}</>
}

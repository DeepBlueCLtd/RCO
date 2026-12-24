import type React from 'react'
import { useGetOne, useRecordContext } from 'react-admin'
import * as constants from '../constants'
import usePageTitle from '../hooks/usePageTitle'
import { withVaultLetter } from '../utils/reference'

const useItemReference = (item: Item | undefined): string | undefined => {
  const { data: batch } = useGetOne<Batch>(
    constants.R_BATCHES,
    { id: item?.batch },
    { enabled: Boolean(item?.batch) }
  )
  return item && withVaultLetter(batch?.vault, item.itemNumber)
}

/** The reference of an item that doesn't say which vault it is in. */
export default function ItemReference({
  item
}: Readonly<{
  item: Item
}>): React.ReactElement {
  return <>{useItemReference(item)}</>
}

/** Names the browser tab after the item shown. Shows nothing itself. */
export const ItemTitle = (): null => {
  const reference = useItemReference(useRecordContext<Item>())
  usePageTitle(reference && `Item ${reference}`)
  return null
}

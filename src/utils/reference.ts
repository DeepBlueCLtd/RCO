import type { DataProvider } from 'react-admin'
import * as constants from '../constants'

/**
 * A batch or item reference, as users see it on every page and document: the
 * stored number, with the first letter of the vault in front (`V35/2026/1`).
 */
export const withVaultLetter = (
  vault: string | null | undefined,
  number: string | null | undefined
): string => `${vault?.[0] ?? ''}${number ?? ''}`

export const batchReference = (
  batch: Pick<Batch, 'vault' | 'batchNumber'> | undefined
): string => withVaultLetter(batch?.vault, batch?.batchNumber)

export const itemReference = (
  item: Pick<RichItem, 'vault' | 'itemNumber'> | undefined
): string => withVaultLetter(item?.vault, item?.itemNumber)

/**
 * The references of items read from the `item` table. It doesn't hold the
 * vault, so this reads it from their batches.
 */
export const getItemReferences = async (
  dataProvider: DataProvider,
  items: Array<Pick<Item, 'id' | 'batch' | 'itemNumber'>>
): Promise<Record<Item['id'], string>> => {
  const ids = [...new Set(items.map(({ batch }) => batch))].filter(Boolean)
  const { data: batches } =
    ids.length > 0
      ? await dataProvider.getMany<Batch>(constants.R_BATCHES, { ids })
      : { data: [] }
  return Object.fromEntries(
    items.map(({ id, batch, itemNumber }) => [
      id,
      withVaultLetter(batches.find((b) => b.id === batch)?.vault, itemNumber)
    ])
  )
}

import { useDataProvider, useNotify, useRefresh } from 'react-admin'
import { getItemReferences } from '../utils/reference'
import * as constants from '../constants'

/** On loan, or in a dispatch or destruction (pending or completed) */
export const isTaken = ({
  loanedTo,
  dispatchJob,
  destruction
}: Pick<Item, 'loanedTo' | 'dispatchJob' | 'destruction'>): boolean =>
  Boolean(loanedTo) || Boolean(dispatchJob) || Boolean(destruction)

/**
 * Checks that items can still be loaned, dispatched or destroyed. A colleague
 * may have taken some since they were ticked, so this reads them from the
 * server. If any is taken, it says so and refreshes the page.
 */
export default function useCheckAvailable(): (
  ids: Array<Item['id']>
) => Promise<boolean> {
  const dataProvider = useDataProvider()
  const notify = useNotify()
  const refresh = useRefresh()

  return async (ids) => {
    const { data } = await dataProvider.getMany<Item>(constants.R_ITEMS, {
      ids
    })
    const taken = data.filter(isTaken)
    if (taken.length === 0) return true

    const named = taken.slice(0, 5)
    const names = Object.values(await getItemReferences(dataProvider, named))
    if (taken.length > names.length) names.push('others')
    notify(
      `Nothing was changed. Now on loan, or in a dispatch or destruction: ${names.join(
        ', '
      )}`,
      { type: 'error' }
    )
    refresh()
    return false
  }
}

import { hasValue } from '../../utils/has-value'

export type ItemAction =
  | 'dispatch'
  | 'destroy'
  | 'location'
  | 'loan'
  | 'loanReturn'
  | 'itemReturn'
  | 'remove'

type State = Pick<
  Item,
  'loanedTo' | 'destruction' | 'dispatchJob' | 'dispatchedDate'
>

const NONE_TICKED = 'Tick some items first'

/**
 * Why an action can't be used on the ticked items, or undefined if it can.
 * `items` is undefined while they are being read.
 */
export const whyBlocked = (
  action: ItemAction,
  ticked: number,
  items: State[] | undefined,
  canWrite: boolean
): string | undefined => {
  if (!canWrite) return 'Your role can\'t change items'
  if (ticked === 0) return NONE_TICKED
  if (action === 'remove') return undefined
  if (items === undefined || items.length < ticked) return 'Reading the items'

  if (action === 'itemReturn') {
    return items.every((item) => hasValue(item.dispatchedDate))
      ? undefined
      : 'Only for items that have been dispatched'
  }
  if (items.some((item) => hasValue(item.destruction))) {
    return 'A ticked item is in a destruction'
  }
  if (
    items.some(
      (item) => hasValue(item.dispatchJob) || hasValue(item.dispatchedDate)
    )
  ) {
    return 'A ticked item is in a dispatch'
  }
  if (action === 'loanReturn') {
    return items.every((item) => hasValue(item.loanedTo))
      ? undefined
      : 'Only for items that are on loan'
  }
  return items.some((item) => hasValue(item.loanedTo))
    ? 'A ticked item is on loan'
    : undefined
}

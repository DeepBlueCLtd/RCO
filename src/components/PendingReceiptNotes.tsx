import { DateTime } from 'luxon'
import Recent from './Recent'
import * as constants from '../constants'
import { DateField } from 'react-admin'
import HastenerSentField from './HastenerSentField'
import type { SxProps } from '@mui/material'

const rowStyle = (dispatch: Dispatch): SxProps => {
  const { dispatchedAt, lastHastenerSent, receiptReceived } = dispatch
  const date = lastHastenerSent ?? dispatchedAt
  if (!date) return {}

  const { weeks = 0 } = DateTime.now()
    .diff(DateTime.fromISO(date), ['week'])
    .toObject()

  if (!receiptReceived) {
    if (lastHastenerSent && weeks >= 4) {
      return { backgroundColor: 'red' }
    } else if (!lastHastenerSent && dispatchedAt && weeks >= 4) {
      return { backgroundColor: 'red' }
    }
  }

  return {}
}

// Sent, with no receipt yet. Mock mode stores 'null' for dispatches not sent.
const filter = {
  dispatchedAt_neq: process.env.MOCK ? 'null' : null,
  receiptReceived: null
}

// The same, as the filters of the dispatch list
const search = `filter=${JSON.stringify(
  process.env.MOCK
    ? { dispatchedAt_neq: 'null', receiptReceived: null }
    : { dispatchedAt__notnull: 'dummy', receiptReceived__null: 'dummy' }
)}`

export default function PendingReceiptNotes(): React.ReactElement {
  return (
    <Recent<Dispatch>
      label='Pending Receipt Notes'
      rowSx={rowStyle}
      resource={constants.R_DISPATCH}
      fields={[
        { source: 'name' },
        { source: 'dispatchedAt', component: DateField },
        { source: 'lastHastenerSent', component: HastenerSentField }
      ]}
      filter={filter}
      // the longest wait first, so that overdue ones are not cut off
      sort={{ field: 'dispatchedAt', order: 'ASC' }}
      expandable
      search={search}
    />
  )
}

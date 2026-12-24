import type { ReactElement } from 'react'
import { useGetList } from 'react-admin'
import { Typography } from '@mui/material'
import { ItemsPanel } from '../../components/RecordWithItems'
import * as constants from '../../constants'
import { AuditType } from '../../utils/activity-types'
import ItemList, { NoItems } from '../items/ItemList'
import { MAX_JOB_ITEMS } from '../items/job-operations'
import { findSentItems } from './sent-items'

const TITLE = 'Dispatched items'
const pagination = { page: 1, perPage: MAX_JOB_ITEMS }

const Note = ({ children }: Readonly<{ children: string }>): ReactElement => (
  <Typography variant='body2' sx={{ paddingTop: '8px' }}>
    {children}
  </Typography>
)

/**
 * The items that a dispatch was sent with. An item that comes back no longer
 * names its dispatch, so they are read from the audit log. The log can lack
 * some of them, so the items that still name the dispatch are added.
 */
export default function SentItems({
  id
}: Readonly<{ id: number }>): ReactElement {
  const entries = useGetList<Audit>(constants.R_AUDIT, {
    filter: {
      resource: constants.R_ITEMS,
      activityType: AuditType.SENT,
      subjectId: id
    },
    pagination
  })
  const away = useGetList<Item>(constants.R_ITEMS, {
    filter: { dispatchJob: id },
    pagination
  })
  if (entries.error ?? away.error) {
    return (
      <ItemsPanel title={TITLE}>
        <Note>The items could not be read. Reload the page to try again.</Note>
      </ItemsPanel>
    )
  }
  if (entries.data === undefined || away.data === undefined) {
    return <ItemsPanel title={TITLE}>{null}</ItemsPanel>
  }

  const { ids, log } = findSentItems(
    entries.data.map(({ dataId }) => dataId),
    away.data.map((item) => item.id)
  )

  return (
    <ItemsPanel title={TITLE}>
      {log === 'empty' && (
        <Note>
          The audit log has no list of what was sent. Items that have been
          returned since are missing here.
        </Note>
      )}
      {log === 'partial' && (
        <Note>
          The audit log lists only some of what was sent. Items that have been
          returned since may be missing here.
        </Note>
      )}
      <ItemList
        storeKey={`${constants.R_DISPATCH}-${id}-sent-items`}
        filter={ids.length > 0 ? { id: ids } : { dispatchJob: id }}
        preferenceKey={`datagrid-${constants.R_DISPATCH}-sent-items`}
        bulkActionButtons={false}
        filtersShown={['q', 'batch', 'mediaType']}
        hiddenColumns={['destructionDate', 'dispatchedDate']}
        empty={<NoItems>No items name this dispatch.</NoItems>}
      />
    </ItemsPanel>
  )
}

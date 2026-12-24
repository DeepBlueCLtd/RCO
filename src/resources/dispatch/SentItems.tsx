import type { ReactElement } from 'react'
import { useGetList } from 'react-admin'
import { Typography } from '@mui/material'
import { ItemsPanel } from '../../components/RecordWithItems'
import * as constants from '../../constants'
import { AuditType } from '../../utils/activity-types'
import ItemList, { NoItems } from '../items/ItemList'

const TITLE = 'Dispatched items'

/**
 * The items that a dispatch was sent with. An item that comes back no longer
 * names its dispatch, so they are read from the audit log. Dispatches from
 * before VAL recorded that show the items that still name them.
 */
export default function SentItems({ id }: { id: number }): ReactElement {
  const { data, isPending } = useGetList<Audit>(constants.R_AUDIT, {
    filter: {
      resource: constants.R_ITEMS,
      activityType: AuditType.SENT,
      subjectId: id
    },
    pagination: constants.ALL_ROWS
  })
  if (isPending) return <ItemsPanel title={TITLE}>{null}</ItemsPanel>

  const ids = [...new Set(data?.map(({ dataId }) => dataId))]
  const recorded = ids.length > 0

  return (
    <ItemsPanel title={TITLE}>
      {!recorded && (
        <Typography variant='body2' sx={{ paddingTop: '8px' }}>
          The audit log has no list of what was sent. Items that have been
          returned since are missing here.
        </Typography>
      )}
      <ItemList
        storeKey={`${constants.R_DISPATCH}-${id}-sent-items`}
        filter={recorded ? { id: ids } : { dispatchJob: id }}
        preferenceKey={`datagrid-${constants.R_DISPATCH}-sent-items`}
        bulkActionButtons={false}
        filtersShown={['q', 'batch', 'mediaType']}
        hiddenColumns={['destructionDate', 'dispatchedDate']}
        empty={<NoItems>No items name this dispatch.</NoItems>}
      />
    </ItemsPanel>
  )
}

import { useMemo } from 'react'
import {
  Datagrid,
  DateField,
  FunctionField,
  ListContextProvider,
  Pagination,
  TextField,
  useGetList,
  useList
} from 'react-admin'
import { useParams } from 'react-router-dom'
import { ItemName } from '../audit/AuditList'
import SourceField from '../../components/SourceField'
import * as constants from '../../constants'
import { ItemsPanel } from '../../components/RecordWithItems'
import { NoItems } from './ItemList'
import { AuditType } from '../../utils/activity-types'

/**
 * What has happened to an item. Entries that only edit its details are left
 * out, but not those that name another record, such as the dispatch it was
 * added to. The server can't filter on that, so it is done here.
 */
export const isEvent = ({ activityType, subjectResource }: Audit): boolean =>
  activityType !== AuditType.EDIT || Boolean(subjectResource)

export default function ItemHistory(): React.ReactElement {
  const { id } = useParams()
  const { data, isPending } = useGetList<Audit>(constants.R_AUDIT, {
    filter: { resource: constants.R_ITEMS, dataId: id },
    sort: { field: 'id', order: 'DESC' },
    pagination: constants.ALL_ROWS
  })
  const events = useMemo(() => data?.filter(isEvent), [data])
  const list = useList<Audit>({
    data: events,
    isPending,
    resource: constants.R_AUDIT,
    sort: { field: 'dateTime', order: 'DESC' },
    perPage: 10
  })
  return (
    <ItemsPanel title='History'>
      <ListContextProvider value={list}>
        <Datagrid
          bulkActionButtons={false}
          rowClick={false}
          empty={<NoItems>No history yet.</NoItems>}>
          <DateField source='dateTime' label='Date' />
          <TextField<Audit> source='activityType' label='Status' />
          <TextField<Audit> source='activityDetail' label='Remarks' />
          <FunctionField<Audit>
            label='Subject'
            render={(record) => {
              return record.subjectResource === constants.R_ITEMS ? (
                <ItemName id={record.subjectId} />
              ) : (
                <SourceField<Audit>
                  source='subjectId'
                  reference={record.subjectResource ?? null}
                  link='show'
                />
              )
            }}
          />
          <SourceField<Audit> source='user' reference={constants.R_USERS} />
        </Datagrid>
        <Pagination />
      </ListContextProvider>
    </ItemsPanel>
  )
}

import {
  Datagrid,
  DateField,
  List,
  TextField,
  type DatagridProps,
  useListContext,
  useDataProvider,
  useNotify,
  useRefresh,
  useRecordContext,
  SearchInput,
  useGetMany
} from 'react-admin'
import { Button } from '@mui/material'
import PageHeading from '../../components/PageHeading'
import Reason from '../../components/Reason'
import FlexBox from '../../components/FlexBox'
import * as constants from '../../constants'
import { nowDate } from '../../providers/dataProvider/dataprovider-utils'
import { useLocation } from 'react-router-dom'
import NullUndefinedFilter from '../../components/NullUndefinedFilter'
import useAudit from '../../hooks/useAudit'
import { AuditType } from '../../utils/activity-types'
import { getUser } from '../../providers/authProvider'

const filters = [
  <SearchInput source='q' key='q' alwaysOn />,
  <NullUndefinedFilter
    label='Dispatched'
    source={process.env.MOCK ? 'dispatchedAt_neq' : 'dispatchedAt__notnull'}
    opposite={process.env.MOCK ? 'dispatchedAt_eq' : 'dispatchedAt__null'}
    key='dispatched'
  />,
  <NullUndefinedFilter
    label='Not Dispatched'
    source={process.env.MOCK ? 'dispatchedAt_eq' : 'dispatchedAt__null'}
    opposite={process.env.MOCK ? 'dispatchedAt_neq' : 'dispatchedAt__notnull'}
    key='not_dispatched'
  />,
  <NullUndefinedFilter
    label='Pending Receipt Note'
    source={process.env.MOCK ? 'receiptReceived_eq' : 'receiptReceived__null'}
    opposite={process.env.MOCK ? 'dispatchedAt_eq' : 'dispatchedAt__null'}
    key='receiptPending'
  />
]

const BulkActions = (): React.ReactElement => {
  const { selectedIds } = useListContext<Dispatch>()
  const dataProvider = useDataProvider()
  const refresh = useRefresh()
  const notify = useNotify()
  const audit = useAudit()
  const user = getUser()
  const { data } = useGetMany<Dispatch>(constants.R_DISPATCH, {
    ids: selectedIds
  })

  const awaitingReceipt =
    data?.every((d) => d.dispatchedAt !== null && d.receiptReceived === null) ??
    false

  const receiptReceived = async (): Promise<void> => {
    await dataProvider.updateMany<Dispatch>(constants.R_DISPATCH, {
      ids: selectedIds,
      data: {
        receiptReceived: nowDate()
      }
    })

    const promises = selectedIds.map(async (id) => {
      await audit({
        resource: constants.R_DISPATCH,
        activityType: AuditType.RECEIPT_NOTE_RECEIVED,
        dataId: id,
        activityDetail: 'Receipt note received',
        securityRelated: false,
        subjectResource: null,
        subjectId: null
      })
    })

    await Promise.all(promises)

    refresh()
    notify(`Receipt Received for ${selectedIds.length} items`, {
      type: 'success'
    })
  }
  const rolesThatCanCreateReceiptNote = ['rco-user', 'rco-power-user']
  return (
    <FlexBox>
      {user && rolesThatCanCreateReceiptNote.includes(user.userRole) ? (
        <Reason
          why={
            awaitingReceipt
              ? undefined
              : 'Only for dispatches that have been sent, with no receipt yet'
          }>
          <Button
            disabled={!awaitingReceipt}
            onClick={() => {
              void receiptReceived()
            }}
            size='small'
            variant='outlined'>
            Receipt Note Received
          </Button>
        </Reason>
      ) : null}
    </FlexBox>
  )
}

export default function DispatchList(
  props: Readonly<DatagridProps>
): React.ReactElement {
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const storeKey = searchParams.get('filter')
    ? 'filtered-dispatch-list'
    : 'simple-dispatch-list'

  return (
    <List
      storeKey={storeKey}
      filters={filters}
      sort={{ field: 'id', order: 'DESC' }}
      exporter={false}
      filterDefaultValues={
        process.env.MOCK
          ? { dispatchedAt_eq: false }
          : { dispatchedAt__null: true }
      }>
      <PageHeading title='Dispatches' />
      <Datagrid
        rowClick='show'
        bulkActionButtons={props.bulkActionButtons ?? <BulkActions />}>
        <TextField<Dispatch> source='name' label='Reference' />
        <TextField<Dispatch> source='toName' />
        <TextField<Dispatch> source='remarks' />
        <ConditionalDateField<Dispatch>
          label='Dispatched At'
          source='dispatchedAt'
          resource={constants.R_DISPATCH}
        />
        <ConditionalDateField<Dispatch>
          label='Receipt Received'
          source='receiptReceived'
          resource={constants.R_DISPATCH}
        />
        <ConditionalDateField<Dispatch>
          label='Last Hastener Sent'
          source='lastHastenerSent'
          resource={constants.R_DISPATCH}
        />
      </Datagrid>
    </List>
  )
}

interface Props<T> {
  label: string
  source: keyof T
  resource: any
}

export const ConditionalDateField = <T extends Dispatch | Destruction>({
  label,
  source,
  resource
}: Readonly<Props<T>>): React.ReactElement => {
  const value = useRecordContext(resource)?.[source as string]

  return value !== 'null' && !!value ? (
    <DateField source={source as string} label={label} />
  ) : (
    <></>
  )
}

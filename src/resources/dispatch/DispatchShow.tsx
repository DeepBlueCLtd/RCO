import {
  Button,
  Count,
  DateField,
  EditButton,
  FunctionField,
  Show,
  TopToolbar,
  TextField,
  type UpdateParams,
  useGetOne,
  useNotify,
  useDataProvider,
  useRecordContext,
  useUpdate,
  useRefresh,
  useUpdateMany,
  useRedirect
} from 'react-admin'
import useCanAccess from '../../hooks/useCanAccess'
import * as constants from '../../constants'
import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import FlexBox from '../../components/FlexBox'
import { Typography, Tooltip } from '@mui/material'
import { nowDate } from '../../providers/dataProvider/dataprovider-utils'
import Confirm from '../../components/Confirm'
import ItemList, { BulkActions, NoItems } from '../items/ItemList'
import useAudit from '../../hooks/useAudit'
import DispatchReport from './DispatchReport'
import HastenerReport from './HastenerReport'
import DetailsTable from '../../components/DetailsTable'
import RecordWithItems, {
  DetailsPanel,
  ItemsPanel
} from '../../components/RecordWithItems'
import { RecordTitle } from '../../components/PageHeading'
import SourceField from '../../components/SourceField'
import HistoryButton from '../../components/HistoryButton'
import { getUser } from '../../providers/authProvider'
import { executeDispatch, type UpdateManyFunction } from './dispatch-operations'
import {
  recordReceiptReceived,
  saveDispatchReportPrinted,
  saveHastenerPrinted
} from '../items/item-operations'
import { getItemsToComplete } from '../items/job-operations'

interface ShowActionsProps {
  showEdit: boolean
}

const ShowActions = (props: ShowActionsProps): React.ReactElement => {
  const { showEdit } = props
  const { hasAccess } = useCanAccess()
  const record = useRecordContext<Dispatch>()
  const dispatched = typeof record?.dispatchedAt !== 'undefined'
  const redirect = useRedirect()

  return (
    <>
      <TopToolbar sx={{ paddingTop: 0 }}>
        <FlexBox sx={{ columnGap: 0 }}>
          {hasAccess(constants.R_DISPATCH, { write: true }) && !dispatched && (
            <EditButton />
          )}
          <HistoryButton
            onClick={() => {
              redirect(
                `/audit?filter=${JSON.stringify({
                  dataId: record?.id,
                  resource: constants.R_DISPATCH
                })}`
              )
            }}
          />
          {hasAccess(constants.R_DISPATCH, { write: true })
            ? showEdit && <EditButton />
            : null}
        </FlexBox>
      </TopToolbar>
    </>
  )
}

interface FooterProps {
  handleOpen: (name: DestructionModal) => void
  dispatch: (data: UpdateParams) => Promise<void>
  canComplete: () => Promise<boolean>
}

const Footer = (props: FooterProps): React.ReactElement => {
  const [open, setOpen] = useState(false)
  const record = useRecordContext<Dispatch>()
  const { hasAccess } = useCanAccess()
  const hasWritePermission = hasAccess(constants.R_ITEMS, { write: true })
  const { handleOpen, dispatch, canComplete } = props
  const refresh = useRefresh()
  const [update] = useUpdate<Dispatch>()
  const notify = useNotify()
  const user = getUser()
  const dispatched: boolean =
    !hasWritePermission ||
    (typeof record?.dispatchedAt !== 'undefined' &&
      record?.dispatchedAt !== null &&
      record?.dispatchedAt !== 'null')

  const receiptReceived: boolean =
    !hasWritePermission ||
    (typeof record?.receiptReceived !== 'undefined' &&
      record?.receiptReceived !== null)

  const handleDispatch = async (): Promise<void> => {
    if (await canComplete()) setOpen(true)
  }
  const onConfirm = async (): Promise<void> => {
    // a second click can land while the dialog fades out
    if (!open || record === undefined) return
    setOpen(false)
    await dispatch({
      id: record.id,
      previousData: record,
      data: {
        dispatchedAt: nowDate()
      }
    })
  }

  const sendReceiptReceived = async (): Promise<void> => {
    if (!record) return
    await recordReceiptReceived(record.id, record, update, notify)
    refresh()
  }

  if (typeof record === 'undefined') return <></>
  const rolesThatCanCreateReceiptNote = ['rco-user', 'rco-power-user']
  return (
    <>
      {user && rolesThatCanCreateReceiptNote.includes(user.userRole) ? (
        <FlexBox
          sx={{
            flexDirection: 'column',
            gap: '6px',
            marginBottom: '20px'
          }}>
          <FlexBox
            sx={{
              flexWrap: 'wrap',
              gap: '6px'
            }}>
            <Button
              variant='outlined'
              label='Print Receipt'
              onClick={() => {
                handleOpen('dispatch')
              }}
            />
            {dispatched ? (
              // nothing left to chase once the receipt is back
              !receiptReceived && (
                <Button
                  variant='outlined'
                  label='Print Hastener'
                  onClick={() => {
                    handleOpen('hastener')
                  }}
                />
              )
            ) : (
              <Tooltip
                title={record.reportPrintedAt ? '' : 'Print the receipt first'}>
                <span>
                  <Button
                    variant='contained'
                    label='Dispatch'
                    disabled={!record.reportPrintedAt}
                    onClick={() => {
                      void handleDispatch()
                    }}
                  />
                </span>
              </Tooltip>
            )}
          </FlexBox>
          {dispatched && !receiptReceived && (
            <FlexBox
              sx={{
                flexWrap: 'wrap',
                gap: '6px'
              }}>
              <Tooltip title='Last Hastener Sent Date is updated automatically when hastener is printed'>
                <span>
                  <Button
                    variant='outlined'
                    label='Record Hastener Sent'
                    disabled={true}
                  />
                </span>
              </Tooltip>
              <Button
                variant='outlined'
                label='Receipt Note Received'
                onClick={() => {
                  void sendReceiptReceived()
                }}
              />
            </FlexBox>
          )}
        </FlexBox>
      ) : null}

      <Confirm
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        onOk={() => {
          void onConfirm()
        }}>
        <Typography>
          Are you sure{' '}
          <Count
            filter={{ dispatchJob: record.id }}
            resource={constants.R_ITEMS}
          />{' '}
          items have been sent for dispatch?
        </Typography>
      </Confirm>
    </>
  )
}

export type DestructionModal = 'history' | 'hastener' | 'dispatch' | ''

export default function DispatchShow(): React.ReactElement {
  const [open, setOpen] = useState<DestructionModal>()
  const [update] = useUpdate<Dispatch>()
  const [updateMany] = useUpdateMany<Item>()
  const notify = useNotify()
  const audit = useAudit()
  const refresh = useRefresh()
  const { id } = useParams()
  const dataProvider = useDataProvider()
  const { data: record } = useGetOne<Dispatch>(constants.R_DISPATCH, {
    id: Number(id)
  })

  const handleOpen = (name: DestructionModal): void => {
    setOpen(name)
  }

  // reads the items again, and says why if they can't go
  const getItems = async (): Promise<Item[] | undefined> => {
    const items = await getItemsToComplete(
      constants.R_DISPATCH,
      Number(id),
      dataProvider,
      notify
    )
    if (items === undefined) refresh()
    return items
  }

  const canComplete = async (): Promise<boolean> =>
    (await getItems()) !== undefined

  const dispatch = async (data: UpdateParams): Promise<void> => {
    if (!record?.id || !id) return

    const items = await getItems()
    if (items === undefined) return

    await executeDispatch(
      items,
      parseInt(id),
      record.id,
      data,
      update,
      updateMany as UpdateManyFunction,
      audit,
      notify
    )
  }

  const saveReportPrinted = (): void => {
    if (!record) return
    saveDispatchReportPrinted(record.id, record, update)
      .then(console.log)
      .catch(console.error)
  }

  const saveHastenerPrintedCallback = async (): Promise<void> => {
    if (!record) return
    await saveHastenerPrinted(record.id, record, update, audit, notify)
    refresh()
  }

  return (
    <RecordWithItems>
      <DetailsPanel title='Dispatch'>
        <DispatchReport
          onPrint={saveReportPrinted}
          open={open === 'dispatch'}
          handleOpen={handleOpen}
        />
        <HastenerReport
          open={open === 'hastener'}
          handleOpen={handleOpen}
          onPrint={() => {
            saveHastenerPrintedCallback().catch(console.error)
          }}
        />
        <Show
          actions={
            <ShowActions
              showEdit={
                record?.dispatchedAt === null ||
                record?.dispatchedAt === undefined ||
                record?.dispatchedAt === 'null'
              }
            />
          }
          component={'div'}>
          <RecordTitle<Dispatch> render={({ name }) => `Dispatch ${name}`} />
          <Details />
          <Footer
            handleOpen={handleOpen}
            dispatch={dispatch}
            canComplete={canComplete}
          />
        </Show>
      </DetailsPanel>
      {typeof id !== 'undefined' && <DispatchedItemList id={id} />}
    </RecordWithItems>
  )
}

const DispatchDate = ({
  source
}: {
  source: keyof Dispatch
}): React.ReactElement => (
  <FunctionField<Dispatch>
    render={(record) =>
      record[source] && record[source] !== 'null' ? (
        <DateField<Dispatch> source={source} />
      ) : (
        ''
      )
    }
  />
)

const Details = (): React.ReactElement => (
  <DetailsTable
    rows={[
      [
        'Reference',
        <TextField<Dispatch>
          key='name'
          source='name'
          sx={{ fontWeight: 'bold' }}
        />
      ],
      ['To name', <TextField<Dispatch> key='toName' source='toName' />],
      [
        'To address',
        <SourceField<Dispatch>
          key='toAddress'
          source='toAddress'
          reference={constants.R_ADDRESSES}
          sourceField='fullAddress'
          link='show'
        />
      ],
      ['Vault', <TextField<Dispatch> key='vault' source='vault' />],
      ['Created at', <DispatchDate key='createdAt' source='createdAt' />],
      [
        'Created by',
        <SourceField<Dispatch>
          key='createdBy'
          source='createdBy'
          reference={constants.R_USERS}
          link={false}
        />
      ],
      ['Dispatched at', <DispatchDate key='sent' source='dispatchedAt' />],
      [
        'Last hastener',
        <DispatchDate key='hastener' source='lastHastenerSent' />
      ],
      [
        'Receipt received',
        <DispatchDate key='receipt' source='receiptReceived' />
      ],
      ['Remarks', <TextField<Dispatch> key='remarks' source='remarks' />]
    ]}
  />
)

interface DispatchedItemListProps {
  id: string
}

function DispatchedItemList(
  props: DispatchedItemListProps
): React.ReactElement {
  const { id } = props
  const { hasAccess } = useCanAccess()
  const { data } = useGetOne<Dispatch>(constants.R_DISPATCH, {
    id: Number(id)
  })
  const dispatched: boolean =
    data?.dispatchedAt !== undefined && data?.dispatchedAt !== null

  const canEditItem: boolean = useMemo(() => {
    const permission = hasAccess(constants.R_ITEMS, { write: true })
    return !permission
  }, [data])

  const preferenceKey = `datagrid-${constants.R_DISPATCH}-${id}-items-list`

  const bulkActionButtons: false | React.ReactElement = canEditItem ? (
    false
  ) : (
    <BulkActions
      buttons={{
        destroy: false,
        location: false,
        loan: false,
        loanReturn: false,
        itemReturn: false,
        dispatchRemove: true,
        dispatch: false
      }}
      preferenceKey={preferenceKey}
    />
  )

  const title = dispatched ? 'Dispatched items' : 'Items for dispatch'

  return (
    <ItemsPanel title={title}>
      {dispatched ? (
        <Typography variant='caption' align='center' sx={{ fontWeight: '600' }}>
          Items not shown for completed dispatch.
          <br />
          Note: this data can be determined in the backend
        </Typography>
      ) : (
        <ItemList
          storeKey={`${constants.R_DISPATCH}-${id}-items-list`}
          filter={{ dispatchJob: id }}
          preferenceKey={preferenceKey}
          bulkActionButtons={
            bulkActionButtons ?? <BulkActions preferenceKey={preferenceKey} />
          }
          filtersShown={['q', 'batch', 'mediaType']}
          hiddenColumns={['location', 'destructionDate', 'dispatchedDate']}
          empty={
            <NoItems>
              There are no items in this dispatch. To add some, tick them in
              Live Items and choose Dispatch.
            </NoItems>
          }
        />
      )}
    </ItemsPanel>
  )
}

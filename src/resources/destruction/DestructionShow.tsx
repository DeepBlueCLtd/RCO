import type React from 'react'
import { useMemo, useState } from 'react'
import {
  Button,
  Show,
  TextField,
  useRecordContext,
  useUpdate,
  useGetIdentity,
  useNotify,
  useDataProvider,
  useGetOne,
  type UpdateParams,
  Count,
  useUpdateMany,
  TopToolbar,
  EditButton,
  useRedirect,
  useRefresh
} from 'react-admin'
import { Tooltip, Typography } from '@mui/material'
import { RecordTitle } from '../../components/PageHeading'
import FlexBox from '../../components/FlexBox'
import * as constants from '../../constants'
import { nowDate } from '../../providers/dataProvider/dataprovider-utils'
import DestructionReport from './DestructionReport'
import ItemList, { BulkActions, NoItems } from '../items/ItemList'
import { useParams } from 'react-router-dom'
import useCanAccess from '../../hooks/useCanAccess'
import Confirm from '../../components/Confirm'
import useAudit from '../../hooks/useAudit'
import DetailsTable from '../../components/DetailsTable'
import RecordWithItems, {
  DetailsPanel,
  ItemsPanel
} from '../../components/RecordWithItems'
import HistoryButton from '../../components/HistoryButton'
import { ConditionalDateField } from '../dispatch/DispatchList'
import { getUser } from '../../providers/authProvider'
import {
  executeDestruction,
  isFinalised,
  type UpdateManyFunction
} from './destruction-operations'
import { saveDestructionReportPrinted } from '../items/item-operations'
import { getItemsToComplete } from '../items/job-operations'

const Finalised = (): React.ReactElement => {
  const record = useRecordContext<Destruction>()

  const label = isFinalised(record) ? 'Finalised' : 'Pending'

  return <Typography variant='body2'>{label}</Typography>
}

const ShowActions = (): React.ReactElement => {
  const { hasAccess } = useCanAccess()
  const record = useRecordContext<Destruction>()
  const finalised = isFinalised(record)
  const redirect = useRedirect()

  return (
    <>
      <TopToolbar>
        {hasAccess(constants.R_DESTRUCTION, { write: true }) && !finalised && (
          <EditButton />
        )}
        <HistoryButton
          onClick={() => {
            redirect(
              `/audit?filter=${JSON.stringify({
                resource: constants.R_DESTRUCTION,
                dataId: record?.id
              })}`
            )
          }}
        />
      </TopToolbar>
    </>
  )
}

interface FooterProps {
  handleOpen: (open: DestructionModal) => void
  destroy: (data: UpdateParams) => Promise<void>
  canComplete: () => Promise<boolean>
}

const Footer = (props: Readonly<FooterProps>): React.ReactElement => {
  const record = useRecordContext<Destruction>()
  const { hasAccess } = useCanAccess()
  const [open, setOpen] = useState(false)
  const hasWritePermission = hasAccess(constants.R_ITEMS, { write: true })
  const { data } = useGetIdentity()
  const { handleOpen, destroy, canComplete } = props
  const user = getUser()
  const destroyed: boolean = !hasWritePermission || isFinalised(record)

  const handleDestroy = async (): Promise<void> => {
    if (await canComplete()) setOpen(true)
  }

  const onConfirm = async (): Promise<void> => {
    // a second click can land while the dialog fades out
    if (!open || record === undefined) return
    setOpen(false)
    await destroy({
      id: record.id,
      previousData: record,
      data: {
        finalisedBy: data?.id,
        finalisedAt: nowDate()
      }
    })
  }

  if (typeof record === 'undefined') return <></>
  const DestructionCetificateAndDestoryCanAccessBy = [
    'rco-user',
    'rco-power-user'
  ]
  return (
    <>
      {user &&
      DestructionCetificateAndDestoryCanAccessBy.includes(user.userRole) ? (
        <FlexBox
          sx={{
            flexWrap: 'wrap',
            gap: '6px',
            marginBottom: '20px'
          }}>
          <Button
            variant='outlined'
            label='Destruction Certificate'
            onClick={() => {
              handleOpen('report')
            }}
          />
          <Tooltip
            title={
              destroyed || record.reportPrintedAt
                ? ''
                : 'Print the destruction certificate first'
            }>
            <span>
              <Button
                variant='contained'
                label='Destroy'
                disabled={destroyed || !record.reportPrintedAt}
                onClick={() => {
                  void handleDestroy()
                }}
              />
            </span>
          </Tooltip>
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
            filter={{ destruction: record.id }}
            resource={constants.R_ITEMS}
          />{' '}
          items have been sent for destruction?
        </Typography>
      </Confirm>
    </>
  )
}

export type DestructionModal = 'history' | 'report' | ''

export default function DestructionShow(): React.ReactElement {
  const [open, setOpen] = useState<DestructionModal>('')
  const [update] = useUpdate<Destruction>()
  const [updateMany] = useUpdateMany<Item>()
  const notify = useNotify()
  const audit = useAudit()
  const refresh = useRefresh()
  const { id } = useParams()
  const dataProvider = useDataProvider()
  const { data: record } = useGetOne<Destruction>(constants.R_DESTRUCTION, {
    id: Number(id)
  })

  const handleOpen = (value: DestructionModal): void => {
    setOpen(value)
  }

  // reads the items again, and says why if they can't go
  const getItems = async (): Promise<Item[] | undefined> => {
    const items = await getItemsToComplete(
      constants.R_DESTRUCTION,
      Number(id),
      dataProvider,
      notify
    )
    if (items === undefined) refresh()
    return items
  }

  const canComplete = async (): Promise<boolean> =>
    (await getItems()) !== undefined

  const destroy = async (data: UpdateParams): Promise<void> => {
    if (!record?.id || !id) return

    const items = await getItems()
    if (items === undefined) return

    await executeDestruction(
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
    saveDestructionReportPrinted(record.id, record, update)
      .then(console.log)
      .catch(console.error)
  }

  return (
    <RecordWithItems>
      <DetailsPanel title='Destruction'>
        <DestructionReport
          onPrint={saveReportPrinted}
          open={open === 'report'}
          handleOpen={handleOpen}
        />
        <Show component={'div'} actions={<ShowActions />}>
          <RecordTitle<Destruction>
            render={({ name }) => `Destruction ${name}`}
          />
          <DetailsTable
            rows={[
              [
                'Reference',
                <TextField<Destruction>
                  key='name'
                  source='name'
                  sx={{ fontWeight: 'bold' }}
                />
              ],
              ['Status', <Finalised key='status' />],
              [
                'Finalised at',
                <ConditionalDateField<Destruction>
                  key='finalisedAt'
                  label='Finalised at'
                  source='finalisedAt'
                  resource={constants.R_DESTRUCTION}
                />
              ],
              ['Vault', <TextField<Destruction> key='vault' source='vault' />],
              [
                'Remarks',
                <TextField<Destruction> key='remarks' source='remarks' />
              ]
            ]}
          />
          <Footer
            handleOpen={handleOpen}
            destroy={destroy}
            canComplete={canComplete}
          />
        </Show>
      </DetailsPanel>
      {typeof id !== 'undefined' && <DestructionItemList id={id} />}
    </RecordWithItems>
  )
}

interface DestructionItemListProps {
  id: string
}

function DestructionItemList(
  props: Readonly<DestructionItemListProps>
): React.ReactElement {
  const { id } = props
  const { hasAccess } = useCanAccess()
  const { data } = useGetOne<Destruction>(constants.R_DESTRUCTION, {
    id: Number(id)
  })
  const preferenceKey = `datagrid-${constants.R_DESTRUCTION}-${id}-items-list`

  const destroyed: boolean = useMemo(() => {
    const permission = hasAccess(constants.R_ITEMS, { write: true })
    return permission && isFinalised(data)
  }, [data])

  const bulkActionButtons: false | React.ReactElement = destroyed ? (
    false
  ) : (
    <BulkActions
      buttons={{
        destroy: false,
        dispatch: false,
        location: false,
        loan: false,
        loanReturn: false,
        itemReturn: false,
        destroyRemove: true
      }}
      preferenceKey={preferenceKey}
    />
  )

  return (
    <ItemsPanel title={destroyed ? 'Items destroyed' : 'Items to be destroyed'}>
      <ItemList
        storeKey={`${constants.R_DESTRUCTION}-${id}-items-list`}
        filter={{ destruction: id }}
        preferenceKey={preferenceKey}
        bulkActionButtons={
          bulkActionButtons ?? <BulkActions preferenceKey={preferenceKey} />
        }
        hiddenColumns={['location', 'destructionDate', 'dispatchedDate']}
        empty={
          <NoItems>
            There are no items in this destruction. To add some, tick them in
            Live Items and choose Destroy.
          </NoItems>
        }
      />
    </ItemsPanel>
  )
}

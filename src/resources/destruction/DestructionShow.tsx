import type React from 'react'
import { useMemo, useState } from 'react'
import {
  Button,
  Show,
  SimpleShowLayout,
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
import { Box, Typography } from '@mui/material'
import FlexBox from '../../components/FlexBox'
import * as constants from '../../constants'
import { nowDate } from '../../providers/dataProvider/dataprovider-utils'
import DestructionReport from './DestructionReport'
import ItemList, { BulkActions } from '../items/ItemList'
import { useParams } from 'react-router-dom'
import useCanAccess from '../../hooks/useCanAccess'
import Confirm from '../../components/Confirm'
import useAudit from '../../hooks/useAudit'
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

const Footer = (props: FooterProps): React.ReactElement => {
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
            justifyContent: 'end',
            padding: 2
          }}>
          <Button
            variant='outlined'
            label='Destruction Certificate'
            onClick={() => {
              handleOpen('report')
            }}
          />
          <Button
            variant='contained'
            label='Destroy'
            disabled={destroyed || !record.reportPrintedAt}
            onClick={() => {
              void handleDestroy()
            }}
          />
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
    <FlexBox
      sx={{
        maxWidth: '100vw'
      }}>
      <Box component='fieldset' style={{ width: '500px', padding: '0 15px' }}>
        <legend>
          <Typography variant='h5' align='center' sx={{ fontWeight: '600' }}>
            Destruction
          </Typography>
        </legend>
        <Box>
          <DestructionReport
            onPrint={saveReportPrinted}
            open={open === 'report'}
            handleOpen={handleOpen}
          />
          <Show component={'div'} actions={<ShowActions />}>
            <SimpleShowLayout>
              <TextField<Destruction> source='name' label='Reference' />
              <ConditionalDateField<Destruction>
                label='Finalised at'
                source='finalisedAt'
                resource={constants.R_DESTRUCTION}
              />
              <Finalised />
              <TextField<Destruction> source='remarks' />
              <TextField<Destruction> source='vault' />
            </SimpleShowLayout>
            <Footer
              handleOpen={handleOpen}
              destroy={destroy}
              canComplete={canComplete}
            />
          </Show>
        </Box>
      </Box>
      {typeof id !== 'undefined' && <DestructionItemList id={id} />}
    </FlexBox>
  )
}

interface DestructionItemListProps {
  id: string
}

function DestructionItemList(
  props: DestructionItemListProps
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
        destroyRemove: true
      }}
      preferenceKey={preferenceKey}
    />
  )

  return (
    <Box component='fieldset' style={{ padding: '0 15px', overflowX: 'auto' }}>
      <legend>
        <Typography variant='h5' align='center' sx={{ fontWeight: '600' }}>
          {destroyed ? 'Items destroyed' : 'Items to be destroyed'}
        </Typography>
      </legend>
      <ItemList
        storeKey={`${constants.R_DESTRUCTION}-${id}-items-list`}
        filter={{ destruction: id }}
        preferenceKey={preferenceKey}
        bulkActionButtons={
          bulkActionButtons ?? <BulkActions preferenceKey={preferenceKey} />
        }
      />
    </Box>
  )
}

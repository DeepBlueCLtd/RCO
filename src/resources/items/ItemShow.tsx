import type React from 'react'
import {
  DateField,
  EditButton,
  FunctionField,
  Link,
  Show,
  TextField,
  TopToolbar,
  useGetList,
  useRecordContext,
  useRedirect
} from 'react-admin'
import * as constants from '../../constants'
import TopToolbarField, { sx as SX } from '../../components/TopToolbarField'
import { Typography, type Theme } from '@mui/material'
import useCanAccess from '../../hooks/useCanAccess'
import SourceField from '../../components/SourceField'
import ReferenceField from '../../components/ReferenceField'
import type { SystemStyleObject } from '@mui/system'
import DetailsTable, { CreatedField } from '../../components/DetailsTable'
import PlatformField from '../../components/PlatformField'
import RecordWithItems, { DetailsPanel } from '../../components/RecordWithItems'
import HistoryButton from '../../components/HistoryButton'
import ItemReference, { ItemTitle } from '../../components/ItemReference'
import ItemHistory from './ItemHistory'
import { batchReference } from '../../utils/reference'
import { formatDate } from '../../utils/date'
import { useConfigData } from '../../utils/useConfigData'
import { isDestroyed } from './item-status'

const TO_THE_MINUTE = { dateStyle: 'short', timeStyle: 'short' } as const

/** The codes, handles or caves of an item: one row for each in `refTable`. */
const ProtectionValues = ({
  refTable,
  source
}: Readonly<{
  refTable: string
  source: 'catCode' | 'catHandle' | 'catCave'
}>): React.ReactElement => {
  const record = useRecordContext<Item>()
  const { data = [] } = useGetList(
    refTable,
    { pagination: constants.ALL_ROWS, filter: { item: record?.id } },
    { enabled: record !== undefined }
  )
  return <>{data.map((row) => row[source]).join(', ')}</>
}

const Details = (): React.ReactElement => {
  const configData = useConfigData()

  return (
    <DetailsTable
      rows={[
        [
          'Batch',
          <ReferenceField<Item>
            key='batch'
            source='batch'
            reference={constants.R_BATCHES}
            link='show'>
            <FunctionField<Batch> render={batchReference} />
          </ReferenceField>
        ],
        [
          configData?.projectName ?? '',
          <OfBatch key='project'>
            <SourceField<Batch>
              source='project'
              reference={constants.R_PROJECTS}
              link='show'
            />
          </OfBatch>
        ],
        [
          'Platform',
          <OfBatch key='platform'>
            <PlatformField />
          </OfBatch>
        ],
        [
          'Media type',
          <SourceField<Item>
            key='mediaType'
            source='mediaType'
            reference={constants.R_MEDIA_TYPE}
            link={false}
          />
        ],
        [
          'Legacy media type',
          <SourceField<Item>
            key='legacyMediaType'
            source='legacyMediaType'
            reference={constants.R_MEDIA_TYPE}
            link={false}
          />
        ],
        [
          'Consec/Sheets',
          <TextField<Item> key='consecSheets' source='consecSheets' />
        ],
        [
          'Start',
          <DateField<Item>
            key='start'
            source='startDate'
            showTime
            options={TO_THE_MINUTE}
          />
        ],
        [
          'End',
          <DateField<Item>
            key='end'
            source='endDate'
            showTime
            options={TO_THE_MINUTE}
          />
        ],
        [
          'Vault location',
          <SourceField<Item>
            key='vaultLocation'
            source='vaultLocation'
            reference={constants.R_VAULT_LOCATION}
            link='show'
          />
        ],
        [
          'Muster remarks',
          <TextField<Item> key='musterRemarks' source='musterRemarks' />
        ],
        [
          'Protective marking',
          <SourceField<Item>
            key='marking'
            source='protectiveMarking'
            reference={constants.R_PROTECTIVE_MARKING}
            link={false}
          />
        ],
        [
          configData?.catCode ?? 'Cat code',
          <ProtectionValues
            key='code'
            refTable={constants.R_ITEMS_CODE}
            source='catCode'
          />
        ],
        [
          configData?.catHandle ?? 'Cat handle',
          <ProtectionValues
            key='handle'
            refTable={constants.R_ITEMS_HANDLE}
            source='catHandle'
          />
        ],
        [
          configData?.catCave ?? 'Cat cave',
          <ProtectionValues
            key='cave'
            refTable={constants.R_ITEMS_CAVE}
            source='catCave'
          />
        ],
        ['Remarks', <TextField<Item> key='remarks' source='remarks' />],
        ['Created', <CreatedField key='created' />]
      ]}
    />
  )
}

/** Shows its field for the batch of the item. */
const OfBatch = ({
  children
}: Readonly<{
  children: React.ReactElement
}>): React.ReactElement => (
  <ReferenceField<Item>
    source='batch'
    reference={constants.R_BATCHES}
    link={false}>
    {children}
  </ReferenceField>
)

const sx = (theme: Theme): SystemStyleObject<Theme> => {
  const color = theme.palette.primary.main
  return {
    display: 'flex',
    alignItems: 'center',
    padding: '16px',
    background: 'white',
    justifyContent: 'center',
    color,
    borderRadius: '5px',
    border: '2px solid'
  }
}
interface StatusTextProps {
  record: Item
}

interface ActionLinkProps {
  actionText: string
  linkPathname: string
  text: string | null
}

const ActionLink = ({
  actionText,
  linkPathname,
  text
}: Readonly<ActionLinkProps>): React.ReactElement => {
  return (
    <Typography sx={sx} variant='h5'>
      {actionText}
      <Link to={{ pathname: linkPathname }}>
        <span style={{ textDecoration: 'underline', marginLeft: '5px' }}>
          {text}
        </span>
      </Link>
    </Typography>
  )
}

const StatusText = ({
  record
}: Readonly<StatusTextProps>): React.ReactElement | null => {
  let linkPathname = ''
  let statusText = ''
  let source: keyof Item
  let component: React.ReactElement | null = null
  if (record.destruction !== undefined && record.destruction !== null) {
    linkPathname = `/destruction/${record.destruction}/show`
    source = 'destruction'
    const actionText =
      record.destructionDate !== undefined && record.destructionDate !== null
        ? 'Destroyed at:'
        : 'Pending'
    const dateText =
      record.destructionDate !== undefined && record.destructionDate !== null
        ? formatDate(record.destructionDate)
        : 'Destruction'
    component = (
      <ActionLink
        actionText={actionText}
        linkPathname={linkPathname}
        text={dateText}
      />
    )
  } else if (record.dispatchJob !== undefined && record.dispatchJob !== null) {
    linkPathname = `/dispatch/${record.dispatchJob}/show`
    source = 'dispatchJob'
    const actionText =
      record.dispatchedDate !== undefined && record.dispatchedDate !== null
        ? 'Dispatched at:'
        : 'Pending'
    const dateText =
      record.dispatchedDate !== undefined && record.dispatchedDate !== null
        ? formatDate(record.dispatchedDate)
        : 'Dispatch'
    component = (
      <ActionLink
        actionText={actionText}
        linkPathname={linkPathname}
        text={dateText}
      />
    )
  } else if (record.loanedTo !== undefined && record.loanedTo !== null) {
    source = 'loanedTo'
    statusText = 'Loaned to: '
  } else {
    return null
  }

  return (
    <TopToolbarField<Item> source={source} component='div'>
      {source === 'loanedTo' ? (
        <Typography sx={sx} variant='h5'>
          {statusText}
          <SourceField<Item>
            link='show'
            source={source}
            reference={constants.R_USERS}
            sourceField={source}
            textProps={{
              sx: {
                fontSize: '20px',
                textDecoration: 'underline',
                fontWeight: 'bold',
                marginLeft: '5px'
              }
            }}
          />
        </Typography>
      ) : (
        component
      )}
    </TopToolbarField>
  )
}

const ItemShowActions = (): React.ReactElement | null => {
  const redirect = useRedirect()
  const { hasAccess } = useCanAccess()
  const record = useRecordContext<Item>()
  if (record === undefined) return null

  return (
    <TopToolbar sx={{ alignItems: 'center' }}>
      <TopToolbarField<Item> source='itemNumber'>
        <FunctionField<Item>
          sx={SX}
          render={(item) => <ItemReference item={item} />}
        />
      </TopToolbarField>
      <StatusText record={record} />
      {hasAccess(constants.R_ITEMS, { write: true }) &&
        !isDestroyed(record) && (
          <EditButton to={`/${constants.R_RICH_ITEMS}/${record.id}`} />
        )}
      <HistoryButton
        onClick={() => {
          redirect(
            `/audit?filter=${JSON.stringify({
              dataId: record.id,
              resource: constants.R_ITEMS
            })}`
          )
        }}
      />
    </TopToolbar>
  )
}

export default function ItemShow(): React.ReactElement {
  return (
    <Show
      resource={constants.R_ITEMS}
      component='div'
      actions={<ItemShowActions />}>
      <ItemTitle />
      <RecordWithItems>
        <DetailsPanel title='Item' width={400}>
          <Details />
        </DetailsPanel>
        <ItemHistory />
      </RecordWithItems>
    </Show>
  )
}

import type React from 'react'
import {
  CreateButton,
  EditButton,
  Show,
  TabbedShowLayout,
  TopToolbar,
  FilterButton,
  SelectColumnsButton,
  useShowContext,
  type SelectColumnsButtonProps,
  FunctionField,
  TextField,
  useRedirect
} from 'react-admin'
import { useParams } from 'react-router-dom'
import * as constants from '../../constants'
import { ICON_ITEM, ICON_DETAILS } from '../../constants'
import ItemList, { BulkActions } from '../items/ItemList'
import TopToolbarField, { sx } from '../../components/TopToolbarField'
import { ItemAssetReport } from '../items/ItemsReport'
import { Box, Typography } from '@mui/material'
import useCanAccess from '../../hooks/useCanAccess'
import DetailsTable, { CreatedField } from '../../components/DetailsTable'
import { RecordTitle } from '../../components/PageHeading'
import PlatformField from '../../components/PlatformField'
import SourceField from '../../components/SourceField'
import { useConfigData } from '../../utils/useConfigData'
import StyledTopToolbar from '../../components/StyledTopToolbar'
import { batchReference } from '../../utils/reference'
import HistoryButton from '../../components/HistoryButton'

export interface ShowActionProps {
  handleOpen: (open: boolean) => void
}

const ShowActions = (): React.ReactElement => {
  const { hasAccess } = useCanAccess()
  const { record } = useShowContext<Batch>()
  const redirect = useRedirect()

  return (
    <TopToolbar sx={{ alignItems: 'center' }}>
      <TopToolbarField<Batch> source='batchNumber'>
        <FunctionField<Batch> sx={sx} render={batchReference} />
      </TopToolbarField>
      {hasAccess(constants.R_BATCHES, { write: true }) && <EditButton />}
      <HistoryButton
        onClick={() => {
          if (record) {
            redirect(
              `/audit?filter=${JSON.stringify({
                dataId: record.id,
                resource: constants.R_BATCHES
              })}`
            )
          }
        }}
      />
    </TopToolbar>
  )
}

const ItemActions = ({
  preferenceKey
}: Readonly<SelectColumnsButtonProps>): React.ReactElement => {
  const { id = '' } = useParams()
  const { hasAccess } = useCanAccess()
  const batch: string = id

  return (
    <StyledTopToolbar>
      {hasAccess(constants.R_ITEMS, { write: true }) ? (
        <CreateButton
          label='ADD ITEM'
          to={`/${constants.R_RICH_ITEMS}/create?batch=${batch}`}
        />
      ) : (
        <></>
      )}
      <ItemAssetReport
        storeKey='batch-items-report'
        filterDefaultValues={{ batch }}
      />
      <FilterButton />
      <SelectColumnsButton preferenceKey={preferenceKey} />
    </StyledTopToolbar>
  )
}

export interface HistoryProps {
  handleOpen: (open: boolean) => void
  open: boolean
}

const Details = (): React.ReactElement => {
  const configData = useConfigData()
  return (
    <Box sx={{ maxWidth: '700px' }}>
      <DetailsTable
        rows={[
          [
            configData?.projectName ?? '',
            <SourceField<Batch>
              key='project'
              source='project'
              reference={constants.R_PROJECTS}
              link='show'
            />
          ],
          ['Platform', <PlatformField key='platform' />],
          [
            'Year of receipt',
            <TextField<Batch> key='year' source='yearOfReceipt' />
          ],
          [
            'Vault',
            <SourceField<Batch>
              key='vault'
              source='vault'
              reference={constants.R_VAULT}
              link={false}
            />
          ],
          [
            'Organisation',
            <SourceField<Batch>
              key='organisation'
              source='organisation'
              reference={constants.R_ORGANISATION}
              link={false}
            />
          ],
          [
            'Department',
            <SourceField<Batch>
              key='department'
              source='department'
              reference={constants.R_DEPARTMENT}
              link={false}
            />
          ],
          ['Remarks', <TextField<Batch> key='remarks' source='remarks' />],
          [
            'Receipt notes',
            <TextField<Batch> key='receiptNotes' source='receiptNotes' />
          ],
          ['Created', <CreatedField key='created' />]
        ]}
      />
    </Box>
  )
}

export default function BatchShow(): React.ReactElement {
  const { id } = useParams()
  const preferenceKey = `datagrid-${constants.R_BATCHES}-${id}-items-list`

  return (
    <Show
      actions={<ShowActions />}
      // clipping would stop the item table's headers staying in view
      sx={{ '& .RaShow-card': { overflow: 'visible' } }}>
      <RecordTitle<Batch>
        render={(batch) => `Batch ${batchReference(batch)}`}
      />
      <Typography
        variant='h5'
        sx={{
          fontWeight: 'bold',
          padding: '15px'
        }}>
        <constants.ICON_BATCH /> View Batch
      </Typography>
      <TabbedShowLayout sx={{ paddingBottom: '4px' }}>
        <TabbedShowLayout.Tab label='Items' icon={<ICON_ITEM />}>
          <ItemList
            storeKey={`${constants.R_BATCHES}-${id}-items-list`}
            empty={false}
            filter={{ batch: id }}
            actions={<ItemActions preferenceKey={preferenceKey} />}
            bulkActionButtons={<BulkActions preferenceKey={preferenceKey} />}
            preferenceKey={preferenceKey}
            hiddenColumns={['platform', 'project']}
            disableSyncWithLocation
          />
        </TabbedShowLayout.Tab>
        <TabbedShowLayout.Tab label='Details' icon={<ICON_DETAILS />}>
          <Details />
        </TabbedShowLayout.Tab>
      </TabbedShowLayout>
    </Show>
  )
}

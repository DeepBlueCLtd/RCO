import type React from 'react'
import {
  BooleanField,
  CreateButton,
  Datagrid,
  DateField,
  EditButton,
  FunctionField,
  List,
  Show,
  TextField,
  TopToolbar,
  useRecordContext,
  useShowContext
} from 'react-admin'
import { useNavigate, useParams } from 'react-router-dom'
import DetailsTable, { CreatedField } from '../../components/DetailsTable'
import HistoryButton from '../../components/HistoryButton'
import { RecordTitle } from '../../components/PageHeading'
import PlatformField from '../../components/PlatformField'
import RecordWithItems, {
  DetailsPanel,
  ItemsPanel
} from '../../components/RecordWithItems'
import SourceField from '../../components/SourceField'
import * as constants from '../../constants'
import useCanAccess from '../../hooks/useCanAccess'
import { batchReference } from '../../utils/reference'
import { useConfigData } from '../../utils/useConfigData'
import { NoItems } from '../items/ItemList'

const Actions = (): React.ReactElement => {
  const { id = '' } = useParams()
  const projectId: string = id
  const { hasAccess } = useCanAccess()
  const { record } = useShowContext<Project>()
  const navigate = useNavigate()

  return (
    <TopToolbar sx={{ alignItems: 'center', paddingTop: 0, flexWrap: 'wrap' }}>
      {hasAccess(constants.R_PROJECTS, { write: true }) ? (
        <>
          <EditButton />
          <CreateButton
            label='Add new batch'
            to={`/${constants.R_BATCHES}/create?project=${projectId}`}
          />
        </>
      ) : null}
      <HistoryButton
        onClick={() => {
          if (record) {
            navigate(
              `/audit?filter=${JSON.stringify({
                dataId: record.id,
                resource: constants.R_PROJECTS
              })}`
            )
          }
        }}
      />
    </TopToolbar>
  )
}

const Batches = (): React.ReactElement | null => {
  const id = useRecordContext<Project>()?.id
  const configData = useConfigData()
  if (id === undefined) return null

  return (
    <ItemsPanel title='Batches'>
      <List
        resource={constants.R_BATCHES}
        filter={{ project: id }}
        sort={{ field: 'id', order: 'DESC' }}
        perPage={25}
        storeKey={`${constants.R_PROJECTS}-${id}-batches`}
        disableSyncWithLocation
        exporter={false}
        actions={false}
        empty={
          <NoItems>
            There are no batches for this {configData?.projectName}.
          </NoItems>
        }>
        <Datagrid rowClick='show' bulkActionButtons={false}>
          <FunctionField<Batch>
            label='Reference'
            sortBy='batchNumber'
            render={batchReference}
          />
          <PlatformField label='Platform' sortBy='platform.name' />
          <SourceField<Batch>
            source='department'
            sortBy='department.name'
            reference={constants.R_DEPARTMENT}
            link={false}
          />
          <SourceField<Batch>
            source='organisation'
            sortBy='organisation.name'
            reference={constants.R_ORGANISATION}
            link={false}
          />
          <DateField<Batch> source='createdAt' label='Created at' />
          <TextField<Batch> source='remarks' />
        </Datagrid>
      </List>
    </ItemsPanel>
  )
}

export default function ProjectShow(): React.ReactElement {
  const configData = useConfigData()
  const { hasAccess } = useCanAccess()
  const projectName = configData?.projectName ?? ''

  return (
    <Show component='div' actions={false}>
      <RecordTitle<Project> render={({ name }) => `${projectName} ${name}`} />
      <RecordWithItems>
        <DetailsPanel title={projectName} width={340}>
          <Actions />
          <DetailsTable
            rows={[
              [
                'Name',
                <TextField<Project>
                  key='name'
                  source='name'
                  sx={{ fontWeight: 'bold' }}
                />
              ],
              ['Start', <DateField<Project> key='start' source='startDate' />],
              ['End', <DateField<Project> key='end' source='endDate' />],
              [
                'Enduring',
                <BooleanField<Project>
                  key='enduring'
                  source='enduring'
                  looseValue
                />
              ],
              [
                'Active',
                <BooleanField<Project>
                  key='active'
                  source='active'
                  looseValue
                />
              ],
              [
                'Remarks',
                <TextField<Project> key='remarks' source='remarks' />
              ],
              ['Created', <CreatedField key='created' />]
            ]}
          />
        </DetailsPanel>
        {hasAccess(constants.R_BATCHES, { read: true }) && <Batches />}
      </RecordWithItems>
    </Show>
  )
}

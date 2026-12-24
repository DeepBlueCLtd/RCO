import {
  BooleanField,
  EditButton,
  Show,
  TextField,
  TopToolbar,
  useRecordContext,
  useRedirect
} from 'react-admin'
import {
  R_ITEMS,
  R_MEDIA_TYPE,
  R_PLATFORMS,
  R_VAULT_LOCATION,
  type ResourceTypes
} from '../../constants'
import DetailsTable from '../../components/DetailsTable'
import HistoryButton from '../../components/HistoryButton'
import { RecordTitle } from '../../components/PageHeading'
import RecordWithItems, {
  DetailsPanel,
  ItemsPanel
} from '../../components/RecordWithItems'
import useCanAccess from '../../hooks/useCanAccess'
import { useConfigData } from '../../utils/useConfigData'
import ItemList, { BulkActions, NoItems } from '../items/ItemList'
import { getResourceName } from './utils'

interface ShowActionProps {
  resource: ResourceTypes
}

const Actions = ({
  resource
}: Readonly<ShowActionProps>): React.ReactElement => {
  const { hasAccess } = useCanAccess()
  const record = useRecordContext<IntegerReferenceItem>()
  const redirect = useRedirect()
  return (
    <TopToolbar sx={{ alignItems: 'center', paddingTop: 0 }}>
      <HistoryButton
        onClick={() => {
          redirect(
            `/audit?filter=${JSON.stringify({ dataId: record?.id, resource })}`
          )
        }}
      />
      {hasAccess(resource, { write: true }) ? <EditButton /> : null}
    </TopToolbar>
  )
}

/** The live items on a shelf, or for a platform. */
const LiveItems = ({
  source
}: Readonly<{
  source: typeof R_VAULT_LOCATION | typeof R_PLATFORMS
}>): React.ReactElement | null => {
  const id = useRecordContext<IntegerReferenceItem>()?.id
  if (id === undefined) return null
  const preferenceKey = `datagrid-${source}-items-list`

  return (
    <ItemsPanel title='Live items'>
      <ItemList
        storeKey={`${source}-${id}-items-list`}
        preferenceKey={preferenceKey}
        filter={{ [source]: id, dispatchedDate: null, destructionDate: null }}
        filtersShown={['q', 'batch', 'mediaType']}
        hiddenColumns={['destructionDate', 'dispatchedDate', source]}
        bulkActionButtons={
          <BulkActions
            buttons={{ itemReturn: false }}
            preferenceKey={preferenceKey}
          />
        }
        empty={<NoItems>There are no live items here.</NoItems>}
      />
    </ItemsPanel>
  )
}

interface PropType {
  name: string
}

export default function ReferenceDataShow({
  name
}: Readonly<PropType>): React.ReactElement {
  const configData = useConfigData()
  const { hasAccess } = useCanAccess()
  const resourceName = getResourceName(name, configData)
  const holdsItems = name === R_VAULT_LOCATION || name === R_PLATFORMS

  return (
    <Show resource={name} component='div' actions={false}>
      <RecordTitle<IntegerReferenceItem>
        render={(record) => `${resourceName} ${record.name}`}
      />
      <RecordWithItems>
        <DetailsPanel title={resourceName} width={holdsItems ? 300 : 500}>
          <Actions resource={name as ResourceTypes} />
          <DetailsTable
            rows={[
              ['ID', <TextField key='id' source='id' />],
              [
                'Name',
                <TextField
                  key='name'
                  source='name'
                  sx={{ fontWeight: 'bold' }}
                />
              ],
              ...(name === R_MEDIA_TYPE
                ? [
                    [
                      'Item size',
                      <>
                        <TextField source='itemSize' /> (kept to work out, in
                        future, how much fits on a shelf)
                      </>
                    ] as [string, React.ReactNode]
                  ]
                : []),
              [
                'Active',
                <BooleanField key='active' source='active' looseValue />
              ]
            ]}
          />
        </DetailsPanel>
        {holdsItems && hasAccess(R_ITEMS, { read: true }) && (
          <LiveItems source={name} />
        )}
      </RecordWithItems>
    </Show>
  )
}

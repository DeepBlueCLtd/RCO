import {
  Datagrid,
  FunctionField,
  List,
  SearchInput,
  TextField,
  useRedirect
} from 'react-admin'
import SourceField from '../../components/SourceField'
import * as constants from '../../constants'
import PageHeading from '../../components/PageHeading'
import HistoryButton from '../../components/HistoryButton'
import NullUndefinedFilter from '../../components/NullUndefinedFilter'
import { ConditionalDateField } from '../dispatch/DispatchList'

const filters = [
  <SearchInput source='q' key='q' alwaysOn />,
  <NullUndefinedFilter
    label='Destroyed'
    source={process.env.MOCK ? 'finalisedAt_neq' : 'finalisedAt__notnull'}
    opposite={process.env.MOCK ? 'finalisedAt_eq' : 'finalisedAt__null'}
    key='destroyed'
  />,
  <NullUndefinedFilter
    label='Not Destroyed'
    source={process.env.MOCK ? 'finalisedAt_eq' : 'finalisedAt__null'}
    opposite={process.env.MOCK ? 'finalisedAt_neq' : 'finalisedAt__notnull'}
    key='not_destroyed'
  />
]

export default function DestructionList(): React.ReactElement {
  const redirect = useRedirect()

  return (
    <List
      filters={filters}
      sort={{ field: 'id', order: 'DESC' }}
      exporter={false}
      filterDefaultValues={
        process.env.MOCK
          ? { finalisedAt_eq: false }
          : { finalisedAt__null: true }
      }>
      <PageHeading title='Destructions' />
      <Datagrid rowClick='show' bulkActionButtons={false}>
        <TextField<Destruction> source='name' label='Reference' />
        <ConditionalDateField<Destruction>
          label='Finalised at'
          source='finalisedAt'
          resource={constants.R_DESTRUCTION}
        />
        <SourceField<Destruction>
          source='createdBy'
          sortBy='createdBy.name'
          reference={constants.R_USERS}
        />
        <SourceField<Destruction>
          source='finalisedBy'
          sortBy='finalisedBy.name'
          reference={constants.R_USERS}
        />
        <FunctionField<Destruction>
          label='History'
          render={(record) => {
            return (
              <HistoryButton
                onClick={(e) => {
                  e.stopPropagation()
                  redirect(
                    `/audit?filter=${JSON.stringify({
                      dataId: record.id,
                      resource: constants.R_DESTRUCTION
                    })}`
                  )
                }}
              />
            )
          }}
        />
        <TextField<Destruction> source='remarks' />
      </Datagrid>
    </List>
  )
}

import {
  BooleanField,
  Datagrid,
  DateField,
  List,
  SearchInput,
  TextField
} from 'react-admin'
import PageHeading from '../../components/PageHeading'
import { R_ADDRESSES } from '../../constants'

const filters = [<SearchInput source='q' key='q' alwaysOn />]

export default function AddressList(): React.ReactElement {
  return (
    <List resource={R_ADDRESSES} filters={filters} exporter={false}>
      <PageHeading title='Addresses' />
      <Datagrid rowClick='show' bulkActionButtons={false}>
        <TextField<Address> source='fullAddress' />
        <BooleanField<Address> source='active' looseValue />
        <DateField<Address> source='createdAt' />
        <TextField<Address> source='remarks' />
      </Datagrid>
    </List>
  )
}

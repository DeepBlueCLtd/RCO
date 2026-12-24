import {
  TextField,
  type TextFieldProps,
  type LinkToType,
  FunctionField
} from 'react-admin'
import ReferenceField from './ReferenceField'
import { R_USERS } from '../constants'

interface SourceFieldProps<T> {
  source: keyof T
  label?: string | false
  reference: string | null
  sourceField?: string
  // for the field that shows the value; its source comes from `source`
  textProps?: Omit<TextFieldProps, 'source'>
  link?: LinkToType
  // read by the datagrid header; `<source>.name` sorts by the name shown,
  // not the stored id (soul follows the foreign key)
  sortBy?: string
}

const SourceField = <
  T extends
    | Audit
    | Dispatch
    | Item
    | _Users
    | Batch
    | VaultLocation
    | Destruction
    | Project
    | ProtectiveMarking
    | MediaType
    | LoanUser
>(
  props: Readonly<SourceFieldProps<T>>
): React.ReactElement => {
  const {
    source,
    label,
    reference,
    sourceField = 'name',
    link,
    textProps = {}
  } = props
  // FunctionField renders the referenced user, not a field of this record
  const { record: _textRecord, ...functionProps } = textProps
  return (
    <ReferenceField
      link={link}
      source={source as string}
      reference={reference !== null ? reference : (source as string)}
      label={label}>
      {reference !== undefined && reference === R_USERS ? (
        <FunctionField
          label={label}
          {...functionProps}
          render={(record: _Users) => record.name}
        />
      ) : (
        <TextField source={sourceField} {...textProps} />
      )}
    </ReferenceField>
  )
}

export default SourceField

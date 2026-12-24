import {
  type LinkToType,
  type RaRecord,
  ReferenceField as RaReferenceField,
  type ReferenceFieldProps,
  useResourceDefinition
} from 'react-admin'

// react-admin 4's linking rules, which RCO's screens and printed reports were
// built on: link to the edit view by default, and only to a view that exists.
// react-admin 5 links to the show view by default.
export const useV4Link = <T extends RaRecord>(
  reference: string,
  link: LinkToType<T> = 'edit'
): LinkToType<T> => {
  const { hasEdit, hasShow } = useResourceDefinition({ resource: reference })
  if (link === 'edit' && hasEdit !== true) return false
  if (link === 'show' && hasShow !== true) return false
  return link
}

const ReferenceField = <
  RecordType extends RaRecord = RaRecord,
  ReferenceRecordType extends RaRecord = RaRecord
>(
  props: Readonly<ReferenceFieldProps<RecordType, ReferenceRecordType>>
): React.ReactElement => {
  const link = useV4Link<ReferenceRecordType>(props.reference, props.link)
  return <RaReferenceField {...props} link={link} />
}

export default ReferenceField

import type { ReactElement } from 'react'
import { useRecordContext } from 'react-admin'
import * as constants from '../constants'
import useCanAccess from '../hooks/useCanAccess'
import SourceField from './SourceField'

/** A batch's platform, linked for those who can open its page. */
export default function PlatformField({
  label
}: Readonly<{
  // both are for a table's heading
  label?: string
  sortBy?: string
}>): ReactElement {
  const id = useRecordContext<Batch>()?.platform
  const { hasAccess } = useCanAccess()
  const canOpen = hasAccess('reference-data', { read: true })

  return (
    <SourceField<Batch>
      source='platform'
      label={label}
      reference={constants.R_PLATFORMS}
      // an address, as platforms are not one of react-admin's resources
      link={
        canOpen && id ? () => `/${constants.R_PLATFORMS}/${id}/show` : false
      }
    />
  )
}

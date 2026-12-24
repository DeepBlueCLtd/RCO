import { DateTime } from 'luxon'
import { DateField, useRecordContext } from 'react-admin'
import { DATE_FORMAT } from '../constants'
import type { Theme } from '@mui/material'

interface Props {
  source: string
}

export default function HastenerSentField(
  props: Readonly<Props>
): React.ReactElement {
  const { source } = props
  const dispatchedAt = useRecordContext<Dispatch>()?.dispatchedAt

  if (typeof dispatchedAt === 'undefined' || dispatchedAt === null) return <></>

  const diff: number =
    DateTime.now()
      .diff(DateTime.fromFormat(dispatchedAt, DATE_FORMAT), 'months')
      .toObject().months ?? 0

  return (
    <DateField
      sx={(theme: Theme) =>
        diff >= 1 ? { color: theme.palette.error.light } : {}
      }
      source={source}
    />
  )
}

import type { ReactElement, ReactNode } from 'react'
import { Typography } from '@mui/material'
import { type RaRecord, useRecordContext } from 'react-admin'
import usePageTitle from '../hooks/usePageTitle'

interface Props {
  // also names the browser tab
  title: string | undefined
  // shown in place of the title, if there is more to show
  children?: ReactNode
}

/** The heading at the top of a list. */
export default function PageHeading({
  title,
  children
}: Readonly<Props>): ReactElement {
  usePageTitle(title)
  return (
    <Typography
      variant='h6'
      component='h1'
      sx={{
        fontWeight: 'bold',
        padding: '2px 16px',
        // a linked name, in the size of the rest
        '& a, & a span': { fontSize: 'inherit' }
      }}>
      {children ?? title}
    </Typography>
  )
}

/** Names the browser tab after the record shown. Shows nothing itself. */
export const RecordTitle = <T extends RaRecord>({
  render
}: Readonly<{
  render: (record: T) => string
}>): null => {
  const record = useRecordContext<T>()
  usePageTitle(record && render(record))
  return null
}

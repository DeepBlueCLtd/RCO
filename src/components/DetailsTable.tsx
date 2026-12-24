import type { ReactElement, ReactNode } from 'react'
import { Table, TableBody, TableCell, TableRow } from '@mui/material'

/** A record's details in little height: a label and a value on each line. */
export default function DetailsTable({
  rows
}: {
  rows: Array<[label: string, value: ReactNode]>
}): ReactElement {
  return (
    <Table size='small' sx={{ marginBottom: 1 }}>
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableCell
              component='th'
              scope='row'
              sx={{
                width: '105px',
                padding: '5px 8px 5px 4px',
                color: 'text.secondary',
                verticalAlign: 'top'
              }}>
              {label}
            </TableCell>
            <TableCell sx={{ padding: '5px 4px', overflowWrap: 'anywhere' }}>
              {value}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

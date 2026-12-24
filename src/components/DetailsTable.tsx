import type { ReactElement, ReactNode } from 'react'
import { Table, TableBody, TableCell, TableRow } from '@mui/material'
import { DateField } from 'react-admin'
import * as constants from '../constants'
import SourceField from './SourceField'

/** A record's details in little height: a label and a value on each line. */
export default function DetailsTable({
  rows
}: Readonly<{
  rows: Array<[label: string, value: ReactNode]>
}>): ReactElement {
  return (
    <Table size='small' sx={{ marginBottom: 1 }}>
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableCell
              component='th'
              scope='row'
              sx={{
                width: '1%',
                whiteSpace: 'nowrap',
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

/** When a record was created, and by whom. */
export const CreatedField = (): ReactElement => (
  <>
    <DateField source='createdAt' />{' '}
    <SourceField<Item>
      source='createdBy'
      reference={constants.R_USERS}
      link={false}
    />
  </>
)

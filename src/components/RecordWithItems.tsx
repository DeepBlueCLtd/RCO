import type { ReactElement, ReactNode } from 'react'
import { Box, Typography } from '@mui/material'
import FlexBox from './FlexBox'

interface PanelProps {
  title: string
  children: ReactNode
}

const Legend = ({ title }: Readonly<{ title: string }>): ReactElement => (
  <legend>
    <Typography variant='h5' align='center' sx={{ fontWeight: '600' }}>
      {title}
    </Typography>
  </legend>
)

/** A narrow panel for the details of a record that holds items. */
export const DetailsPanel = ({
  title,
  children,
  width = 300
}: Readonly<PanelProps & { width?: number }>): ReactElement => (
  <Box
    component='fieldset'
    sx={{ flex: `0 0 ${width}px`, minWidth: 0, margin: 0, padding: '0 10px' }}>
    <Legend title={title} />
    {children}
  </Box>
)

/**
 * The items it holds, in the rest of the width. The table scrolls here, both
 * ways, so the column headers, the buttons for ticked items and the details
 * all stay in view.
 */
export const ItemsPanel = ({
  title,
  children
}: Readonly<PanelProps>): ReactElement => (
  <Box
    component='fieldset'
    sx={{
      flex: 1,
      minWidth: 0,
      margin: 0,
      padding: '0 15px',
      '& .RaDatagrid-tableWrapper': {
        overflow: 'auto',
        // leaves room for the app bar, the search box, the buttons and the
        // page numbers
        maxHeight: 'max(300px, calc(100vh - 290px))',
        // width 0: the table's own width must not widen the page
        width: 0,
        minWidth: '100%'
      },
      '--items-header-top': '0px',
      // the buttons for ticked items scroll too, if they don't fit
      '& .RaBulkActionsToolbar-toolbar': {
        overflowX: 'auto',
        justifyContent: 'flex-start',
        width: 0,
        minWidth: '100%'
      },
      '& .RaBulkActionsToolbar-topToolbar': {
        flex: '0 0 auto',
        '& .MuiBox-root': { width: 'auto' },
        '& .MuiButton-root': { whiteSpace: 'nowrap' }
      }
    }}>
    <Legend title={title} />
    {children}
  </Box>
)

export default function RecordWithItems({
  children
}: Readonly<{
  children: ReactNode
}>): ReactElement {
  return <FlexBox sx={{ alignItems: 'flex-start' }}>{children}</FlexBox>
}

import type React from 'react'
import {
  DatagridConfigurable,
  type DatagridConfigurableProps,
  useRecordContext,
  useRedirect,
  useCreatePath,
  useListContext
} from 'react-admin'
import type { ResourceTypes } from '../constants'
import { Preview } from '@mui/icons-material'
import { ButtonBase } from '@mui/material'
import BelowAppBar from './BelowAppBar'

const PreviewButton = ({
  resource
}: Readonly<{
  resource: ResourceTypes
  // the column's heading, read by the datagrid
  label: string
}>): React.ReactElement => {
  const id = useRecordContext()?.id
  const redirect = useRedirect()
  const createPath = useCreatePath()
  const handleClick = (): void => {
    if (resource === 'richItem') {
      // the app may be served from a sub-folder, as the hosted demo is
      const { pathname } = window.location
      window.open(`${pathname}#/${resource}/${id}/show`, '_blank')
      return
    }
    const path = createPath({ resource, type: 'show', id })
    redirect(path)
  }

  return (
    <ButtonBase
      onClick={handleClick}
      aria-label='View'
      title={resource === 'richItem' ? 'View in a new tab' : 'View'}>
      <Preview />
    </ButtonBase>
  )
}

interface Props {
  resource: ResourceTypes
  // taken off the props that react-admin's datagrid gets
  storeKey?: string | false
}

export default function DatagridConfigurableWithShow(
  props: Readonly<DatagridConfigurableProps & Props>
): React.ReactElement {
  // rows don't navigate (the preview button does), as before react-admin 5
  const { children, resource, storeKey, rowClick = false, ...rest } = props

  const { selectedIds } = useListContext()

  const hasBulkActions = rest.bulkActionButtons !== false

  const styles = {
    // the actions and the column headers stay in view while the rows scroll
    '& div:has(> .RaBulkActionsToolbar-toolbar)': {
      position: 'sticky',
      // below the filters, on a list that keeps them in view (FiltersInView)
      top: 'calc(var(--app-bar-height) + var(--filters-height, 0px))',
      zIndex: 3,
      backgroundColor: 'background.paper'
    },
    '& .RaDatagrid-headerCell': {
      // or as set by a panel that scrolls the table itself
      top: `var(--items-header-top, calc(var(--app-bar-height) + var(--filters-height, 0px) + ${
        hasBulkActions ? '48px' : '0px'
      }))`
    },
    '& div .RaBulkActionsToolbar-toolbar,.RaBulkActionsToolbar-collapsed': {
      minHeight: '48px',
      height: '48px',
      position: 'relative',
      transform: 'none',
      justifyContent: 'flex-start',
      '& .RaBulkActionsToolbar-title': {
        display: selectedIds.length > 0 ? 'flex' : 'none'
      },
      '& .MuiBox-root': {
        width: 'auto'
      }
    }
  }

  return (
    <BelowAppBar>
      <DatagridConfigurable sx={styles} rowClick={rowClick} {...rest}>
        <PreviewButton resource={resource} label='View' />
        {children}
      </DatagridConfigurable>
    </BelowAppBar>
  )
}

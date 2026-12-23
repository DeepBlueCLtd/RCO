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
}: {
  resource: ResourceTypes
}): React.ReactElement => {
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
    <ButtonBase onClick={handleClick}>
      <Preview />
    </ButtonBase>
  )
}

interface Props {
  resource: ResourceTypes
  storeKey?: string | false
}

export default function DatagridConfigurableWithShow(
  props: DatagridConfigurableProps & Props
): React.ReactElement {
  // rows don't navigate (the preview button does), as before react-admin 5
  const { children, resource, storeKey = '', rowClick = false, ...rest } = props

  const { selectedIds } = useListContext()

  const hasBulkActions = rest.bulkActionButtons !== false

  const itemsStoreKeys = ['filtered-item-list', 'items-items-list']

  const styles = {
    // the actions and the column headers stay in view while the rows scroll
    '& div:has(> .RaBulkActionsToolbar-toolbar)': {
      position: 'sticky',
      top: 'var(--app-bar-height)',
      zIndex: 3,
      backgroundColor: 'background.paper'
    },
    '& .RaDatagrid-headerCell': {
      top: `calc(var(--app-bar-height) + ${hasBulkActions ? '48px' : '0px'})`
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
  const isItemsList = itemsStoreKeys.includes(storeKey as string)

  const datagrid = (
    <DatagridConfigurable
      sx={isItemsList ? styles : null}
      rowClick={rowClick}
      {...rest}>
      <PreviewButton resource={resource} />
      {children}
    </DatagridConfigurable>
  )
  return isItemsList ? <BelowAppBar>{datagrid}</BelowAppBar> : datagrid
}

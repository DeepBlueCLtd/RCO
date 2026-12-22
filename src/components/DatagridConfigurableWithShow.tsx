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

  const itemsStoreKeys = ['filtered-item-list', 'items-items-list']

  const styles = {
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
  const sx = itemsStoreKeys.includes(storeKey as string) ? styles : null

  return (
    <DatagridConfigurable sx={sx} rowClick={rowClick} {...rest}>
      <PreviewButton resource={resource} />
      {children}
    </DatagridConfigurable>
  )
}

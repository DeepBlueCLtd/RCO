import { fireEvent, render } from '@testing-library/react'
import {
  AdminContext,
  ListContextProvider,
  ResourceContextProvider,
  TextField,
  useList
} from 'react-admin'
import DatagridConfigurableWithShow from '../DatagridConfigurableWithShow'
import { R_RICH_ITEMS } from '../../constants'

const ItemRows = (): React.ReactElement => {
  const list = useList({ data: [{ id: 2016 }], resource: R_RICH_ITEMS })
  return (
    <ResourceContextProvider value={R_RICH_ITEMS}>
      <ListContextProvider value={list}>
        <DatagridConfigurableWithShow
          resource={R_RICH_ITEMS}
          bulkActionButtons={false}>
          <TextField source='id' />
        </DatagridConfigurableWithShow>
      </ListContextProvider>
    </ResourceContextProvider>
  )
}

describe('the view button on an item row', () => {
  afterEach(() => {
    jest.restoreAllMocks()
    window.history.replaceState({}, '', '/')
  })

  // the hosted demo and PR previews are served from a sub-folder
  it.each(['/', '/RCO/demo/'])(
    'opens the item in a new tab, in the app served at %s',
    async (folder) => {
      window.history.replaceState({}, '', `${folder}#/richItem`)
      const open = jest.spyOn(window, 'open').mockReturnValue(null)
      const { findByTestId } = render(
        <AdminContext>
          <ItemRows />
        </AdminContext>
      )
      fireEvent.click(await findByTestId('PreviewIcon'))
      expect(open).toHaveBeenCalledWith(
        `${folder}#/richItem/2016/show`,
        '_blank'
      )
    }
  )
})

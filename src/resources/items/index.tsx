import React from 'react'
import {
  Create,
  Edit,
  FunctionField,
  ShowButton,
  TopToolbar,
  useRecordContext
} from 'react-admin'
import { Navigate } from 'react-router-dom'
import ItemForm from './ItemForm'
import ItemReference, { ItemTitle } from '../../components/ItemReference'
import TopToolbarField, { sx } from '../../components/TopToolbarField'
import { R_ITEMS, R_RICH_ITEMS } from '../../constants'
import * as constants from '../../constants'
import { isDestroyed } from './item-status'
const ItemList = React.lazy(async () => await import('./ItemList'))
const ItemShow = React.lazy(async () => await import('./ItemShow'))

// a card hides its overflow, which would stop the form's buttons from sticking
// to the foot of the window
const cardSx = {
  '& .RaCreate-card, & .RaEdit-card': { overflow: 'visible' }
}

const ItemCreate = (): React.ReactElement => {
  return (
    <Create resource={R_ITEMS} sx={cardSx}>
      <ItemForm />
    </Create>
  )
}

// a destroyed item can't be changed, even by typing the address
const ItemEditForm = (): React.ReactElement => {
  const record = useRecordContext<Item>()
  if (record !== undefined && isDestroyed(record)) {
    return <Navigate to={`/${R_RICH_ITEMS}/${record.id}/show`} replace />
  }
  return (
    <>
      <ItemTitle />
      <ItemForm isEdit />
    </>
  )
}

const ItemEdit = (): React.ReactElement => {
  return (
    <Edit
      mutationMode={constants.MUTATION_MODE}
      resource={R_ITEMS}
      sx={cardSx}
      actions={
        <TopToolbar>
          <TopToolbarField<Item> source='itemNumber'>
            <FunctionField<Item>
              sx={sx}
              render={(record) => <ItemReference item={record} />}
            />
          </TopToolbarField>
          <ShowButton resource={R_RICH_ITEMS} />
        </TopToolbar>
      }>
      <ItemEditForm />
    </Edit>
  )
}

const items: ResourceRoutes = {
  create: ItemCreate,
  edit: ItemEdit,
  list: ItemList,
  show: ItemShow
}

export default items

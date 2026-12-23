import React from 'react'
import { Create, Edit, useRecordContext } from 'react-admin'
import { Navigate } from 'react-router-dom'
import DestructionForm from './DestructionForm'
import { isFinalised } from './destruction-operations'
import * as constants from '../../constants'

const DestructionList = React.lazy(
  async () => await import('./DestructionList')
)
const DestructionShow = React.lazy(
  async () => await import('./DestructionShow')
)

const DestructionCreate = (): React.ReactElement => {
  return (
    <Create>
      <DestructionForm />
    </Create>
  )
}

// a finalised destruction can't be changed, even by typing the address
const DestructionEditForm = (): React.ReactElement => {
  const record = useRecordContext<Destruction>()
  if (record !== undefined && isFinalised(record)) {
    return (
      <Navigate to={`/${constants.R_DESTRUCTION}/${record.id}/show`} replace />
    )
  }
  return <DestructionForm disabledFields={['year', 'name']} isEdit />
}

const DestructionEdit = (): React.ReactElement => {
  return (
    <Edit mutationMode={constants.MUTATION_MODE}>
      <DestructionEditForm />
    </Edit>
  )
}

const destruction: ResourceRoutes = {
  create: DestructionCreate,
  edit: DestructionEdit,
  list: DestructionList,
  show: DestructionShow
}

export default destruction

import type React from 'react'
import {
  SaveButton,
  SimpleForm,
  TextInput,
  Toolbar,
  useCreate,
  useCreatePath,
  useNotify,
  useRecordContext,
  useRedirect,
  useUpdate
} from 'react-admin'
import * as constants from '../../constants'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { ConditionalReferenceInput } from '../batches/BatchForm'
import { Typography } from '@mui/material'
import useAudit from '../../hooks/useAudit'
import { AuditType } from '../../utils/activity-types'

interface Props {
  isEdit?: boolean
  disabledFields?: string[]
}

const schema = yup.object({
  remarks: yup.string().nullable()
})

interface DestructionFormToolbarProps {
  isEdit: boolean
}

const DestructionFormToolbar = (
  props: Readonly<DestructionFormToolbarProps>
): React.ReactElement => {
  const { isEdit } = props

  return (
    <Toolbar>
      <SaveButton label={isEdit ? 'Save' : 'Create'} alwaysEnable />
    </Toolbar>
  )
}

export default function DestructionForm(
  props: Readonly<Props>
): React.ReactElement {
  const { isEdit = false, disabledFields = [] } = props
  const [create] = useCreate<Destruction>()
  const createPath = useCreatePath()
  const redirect = useRedirect()
  const notify = useNotify()
  const [update] = useUpdate<Destruction>()
  const record = useRecordContext<Destruction>()
  const audit = useAudit()

  const onSuccess = (id: number): void => {
    redirect(
      createPath({ resource: constants.R_DESTRUCTION, type: 'show', id })
    )
  }

  const onSubmit = async (data: any): Promise<void> => {
    const { remarks, vault } = data
    const newD: Omit<Destruction, 'id' | 'createdAt' | 'createdBy'> = {
      name: null, // given once it is saved (DestructionLifeCycle)
      remarks,
      finalisedAt: null,
      finalisedBy: null,
      reportPrintedAt: null,
      vault
    }
    await create(
      constants.R_DESTRUCTION,
      { data: newD },
      {
        onSuccess: ({ id }) => {
          notify('Element created')
          onSuccess(id)
        },
        onError: (error) => {
          notify((error as Error).message, { type: 'error' })
        }
      }
    )
  }

  const updateJob = async (data: Destruction): Promise<void> => {
    if (record === undefined) return
    const changedFields: string[] = []

    if (data.remarks !== record.remarks) {
      changedFields.push(
        `Old Remarks: (${record.remarks}), New Remarks: (${data.remarks})`
      )
    }
    if (data.vault !== record.vault) {
      changedFields.push(
        `Old Vault: (${record.vault}), New Vault: (${data.vault})`
      )
    }
    await update(
      constants.R_DESTRUCTION,
      {
        id: data.id,
        data
      },
      {
        onSuccess: () => {
          notify('Element updated')
          onSuccess(data.id)
          if (changedFields.length === 0) return
          void audit({
            resource: constants.R_DESTRUCTION,
            activityType: AuditType.EDIT,
            dataId: data.id,
            activityDetail: changedFields.join(','),
            securityRelated: true,
            subjectResource: null,
            subjectId: null
          })
        }
      }
    )
  }
  const handleSubmit = isEdit ? updateJob : onSubmit
  const pageTitle = isEdit ? 'Edit Destruction' : 'Add new Destruction'
  return (
    <SimpleForm
      toolbar={<DestructionFormToolbar isEdit={isEdit} />}
      resolver={yupResolver(schema)}
      onSubmit={handleSubmit as any}>
      <Typography
        variant='h6'
        sx={{
          fontWeight: 'bold'
        }}>
        {pageTitle}
      </Typography>
      {isEdit && (
        <TextInput
          fullWidth
          disabled={disabledFields.includes('name')}
          source='name'
          label='Reference'
        />
      )}
      <ConditionalReferenceInput
        source='vault'
        reference={constants.R_VAULT}
        isEdit={isEdit}
      />
      <TextInput sx={{ width: '100%' }} source='remarks' />
    </SimpleForm>
  )
}

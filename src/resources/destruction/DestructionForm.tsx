import type React from 'react'
import { useEffect, useState } from 'react'
import {
  SaveButton,
  SimpleForm,
  TextInput,
  Toolbar,
  useCreate,
  useCreatePath,
  useDataProvider,
  useNotify,
  useRecordContext,
  useRedirect,
  useUpdate
} from 'react-admin'
import * as constants from '../../constants'
import { yupResolver } from '@hookform/resolvers/yup'
import * as yup from 'yup'
import { ConditionalReferenceInput } from '../batches/BatchForm'
import { generateReference } from '../../providers/dataProvider/dataprovider-utils'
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
  props: DestructionFormToolbarProps
): React.ReactElement => {
  const { isEdit } = props

  return (
    <Toolbar>
      <SaveButton label={isEdit ? 'Save' : 'Create'} alwaysEnable />
    </Toolbar>
  )
}

export default function DestructionForm(props: Props): React.ReactElement {
  const { isEdit = false, disabledFields = [] } = props
  const dataProvider = useDataProvider()
  const [create] = useCreate<Destruction>()
  const [name, setName] = useState<string | null>(null)
  const createPath = useCreatePath()
  const redirect = useRedirect()
  const notify = useNotify()
  const [update] = useUpdate<Destruction>()
  const record = useRecordContext<Destruction>()
  const audit = useAudit()
  const getName = async (): Promise<string> => {
    const name = await generateReference<Destruction>(
      dataProvider,
      new Date().getFullYear().toString(),
      constants.R_DESTRUCTION,
      'name',
      undefined,
      'VAULT',
      0
    )
    return name
  }
  useEffect(() => {
    getName().then(setName).catch(console.log)
  }, [])

  const onSuccess = (id: number): void => {
    redirect(
      createPath({ resource: constants.R_DESTRUCTION, type: 'show', id })
    )
  }

  const onSubmit = async (data: any): Promise<void> => {
    const { remarks, vault } = data
    try {
      const newD: Omit<Destruction, 'id' | 'createdAt' | 'createdBy'> = {
        name,
        remarks,
        finalisedAt: null,
        finalisedBy: null,
        reportPrintedAt: null,
        vault
      }
      await create(
        constants.R_DESTRUCTION,
        {
          data: newD
        },
        {
          onSuccess: ({ id }) => {
            notify('Element created')
            onSuccess(id)
          }
        }
      )
    } catch (error: any) {
      notify(error.message, { type: 'error' })
    }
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

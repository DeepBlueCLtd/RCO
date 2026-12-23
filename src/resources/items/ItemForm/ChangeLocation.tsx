import { Box, Button } from '@mui/material'
import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import * as constants from '../../../constants'

import {
  Form,
  SelectInput,
  useDataProvider,
  useNotify,
  TextInput
} from 'react-admin'
import FlexBox from '../../../components/FlexBox'
import useVaultLocationAudit from '../../../hooks/useVaultLocationAudit'
import useOneAtATime from '../../../hooks/useOneAtATime'

interface ChangeLocationProps {
  ids: number[]
  onCancel?: () => void
  successCallback?: (data?: any) => void
  errorCallback?: (data?: any) => void
}

const style = {
  position: 'absolute' as 'absolute',
  top: '50%',
  left: '50%',
  transform: 'translate(-50%, -50%)',
  width: 400,
  bgcolor: 'background.paper',
  border: '2px solid #000',
  boxShadow: 24,
  p: 4
}

interface FormState {
  vaultLocation: number
  editRemarks: string
}

export default function ChangeLocation(
  props: ChangeLocationProps
): React.ReactElement {
  const { ids, onCancel, successCallback, errorCallback } = props
  const notify = useNotify()

  const {
    control,
    handleSubmit,
    watch,
    formState: { isDirty }
  } = useForm<FormState>()

  const vaultLocationValue: number | string = watch('vaultLocation')

  const [vaultLocation, setVaultLocation] = useState<IntegerReferenceItem[]>([])
  const dataProvider = useDataProvider()
  const vaultLocationsAudit = useVaultLocationAudit()
  const oneAtATime = useOneAtATime()

  async function onSubmit(values: FormState): Promise<void> {
    try {
      await vaultLocationsAudit(values.vaultLocation, ids, {
        editRemarks: values.editRemarks
      })

      const valuesCopy = values as Partial<FormState>
      delete valuesCopy.editRemarks

      const { data } = await dataProvider.updateMany<Item>(constants.R_ITEMS, {
        ids,
        data: valuesCopy
      })
      notify('Elements updated')
      successCallback?.(data)
    } catch (error) {
      errorCallback?.(error)
    }
  }

  useEffect(() => {
    dataProvider
      .getList<IntegerReferenceItem>(constants.R_VAULT_LOCATION, {
        sort: { field: 'id', order: 'ASC' },
        pagination: { page: 1, perPage: 1000 },
        filter: { active: true }
      })
      .then(({ data }) => {
        setVaultLocation(data)
      })
      .catch(console.log)
  }, [])

  const dirtyVal: boolean = isDirty
  const disabled: boolean = !dirtyVal || typeof vaultLocationValue === 'string'

  return (
    <Box sx={style}>
      <Form>
        <Controller
          control={control}
          name='vaultLocation'
          render={({ field: { onChange, value } }) => (
            <SelectInput
              value={value}
              onChange={(event) => {
                onChange(event.target.value)
              }}
              sx={{ width: '100%' }}
              source='vaultLocation'
              choices={vaultLocation}
            />
          )}
        />
        <Controller
          control={control}
          name='editRemarks'
          render={({ field }) => (
            <TextInput
              multiline
              rows={4}
              source='editRemarks'
              {...field}
              sx={{ width: '100%' }}
            />
          )}
        />
        <FlexBox>
          <Button
            variant='contained'
            disabled={disabled}
            onClick={() => {
              void oneAtATime(async () => {
                await handleSubmit(onSubmit)()
              })
            }}>
            Submit
          </Button>
          <Button color='secondary' variant='outlined' onClick={onCancel}>
            Cancel
          </Button>
        </FlexBox>
      </Form>
    </Box>
  )
}

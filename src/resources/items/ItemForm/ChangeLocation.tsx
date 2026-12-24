import { Box, Button, Typography } from '@mui/material'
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
import useAudit from '../../../hooks/useAudit'
import { auditMoves } from '../../../utils/location-audit'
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
  props: Readonly<ChangeLocationProps>
): React.ReactElement {
  const { ids, onCancel, successCallback, errorCallback } = props
  const notify = useNotify()

  const { control, handleSubmit, watch } = useForm<FormState>()

  const vaultLocationValue: number | string | undefined = watch('vaultLocation')

  const [vaultLocation, setVaultLocation] = useState<IntegerReferenceItem[]>([])
  const dataProvider = useDataProvider()
  const audit = useAudit()
  const oneAtATime = useOneAtATime()

  async function onSubmit(values: FormState): Promise<void> {
    try {
      const { vaultLocation, editRemarks } = values
      // the audit needs the locations that the items are leaving, but is
      // written after the move, in case the server refuses it
      const { data: items } = await dataProvider.getMany<Item>(
        constants.R_ITEMS,
        { ids }
      )
      const { data } = await dataProvider.updateMany<Item>(constants.R_ITEMS, {
        ids,
        data: { vaultLocation }
      })
      await auditMoves(dataProvider, audit, items, vaultLocation, {
        editRemarks
      })
      notify('Elements updated')
      successCallback?.(data)
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'The items were not moved',
        { type: 'error' }
      )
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

  // nothing chosen yet, or the choice was cleared
  const disabled: boolean = typeof vaultLocationValue !== 'number'

  return (
    <Box sx={style}>
      <Typography variant='h6'>
        Change the location of {ids.length}{' '}
        {ids.length === 1 ? 'item' : 'items'}
      </Typography>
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

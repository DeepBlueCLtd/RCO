import {
  AutocompleteInput,
  DateTimeInput,
  TextField,
  TextInput,
  useGetList
} from 'react-admin'
import FlexBox from '../../../components/FlexBox'
import { useFormContext } from 'react-hook-form'
import { useEffect, useRef, useState } from 'react'
import { Box, Card, CardContent, Typography } from '@mui/material'
import SourceField from '../../../components/SourceField'
import { R_BATCHES } from '../../../constants'
import { ConditionalReferenceInput } from '../../batches/BatchForm'
import ProtectionBlockInputs from '../../../components/ProtectionBlockInputs'
import * as constants from '../../../constants'
import { emitter } from './ItemFormToolbar'

const sx = { width: '100%' }
const columnSx = { flex: 1, minWidth: 0 }

const ConsecGuidance = (): React.ReactElement => (
  <Card>
    <CardContent
      sx={{ padding: '12px !important', '& ul': { margin: '8px 0 0' } }}>
      Consec/Sheets should contain one of the following:
      <ul>
        <li>
          The Consec/Serial reference (<strong>125/2022</strong> or similar) for
          mag media, when provided.
        </li>
        <li>
          The acronym <strong>LEP</strong> if a list of effective pages is
          present
        </li>
        <li>
          The count of effective sheets (<strong>12</strong>), for printed
          materials without an LEP
        </li>
        <li>Blank, otherwise</li>
      </ul>
    </CardContent>
  </Card>
)

interface Props {
  heading: React.ReactNode
  batch?: Batch['id']
  disabled?: boolean
  itemId?: Item['id']
  setItemId: React.Dispatch<React.SetStateAction<number | undefined>>
  isRemarksOpen: boolean
  isEdit?: boolean
}

const CoreForm = (props: Readonly<Props>): React.ReactElement => {
  const { heading, batch, disabled, itemId, setItemId, isRemarksOpen, isEdit } =
    props
  const formContext = useFormContext()
  const {
    setValue,
    formState: { isSubmitted, isSubmitting }
  } = formContext
  const [mediaTypes, setMediaTypes] = useState<MediaType[]>([])
  const { data = [] } = useGetList<MediaType>(constants.R_MEDIA_TYPE, {
    pagination: constants.ALL_ROWS
  })
  const dateRef = useRef<HTMLInputElement>(null)
  const mediaTypeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    formContext?.setValue('batch', batch)
  })

  useEffect(() => {
    if (!isEdit)
      setMediaTypes(data.filter((d) => d.active).sort((a, b) => a.id - b.id))
    else
      setMediaTypes(
        data
          .map((d) => (d.active ? d : { ...d, name: `${d.name} (Legacy)` }))
          .sort((a, b) => a.id - b.id)
      )
  }, [data])

  useEffect(() => {
    if (isSubmitted) {
      setItemId(undefined)
    }
  }, [isSubmitted, isSubmitting])

  useEffect(() => {
    emitter.on(constants.ITEM_SAVE, () => {
      if (mediaTypeRef.current) mediaTypeRef.current.click()
    })
    emitter.on(constants.ITEM_CLONE, () => {
      if (dateRef.current) dateRef.current.click()
    })

    return () => {
      emitter.off(constants.ITEM_CLONE)
      emitter.off(constants.ITEM_SAVE)
    }
  }, [])

  const ValueField = ({
    label,
    children
  }: Readonly<{
    label: string
    children: any
  }>): React.ReactElement => {
    return (
      <Typography
        sx={{
          fontWeight: 'bold'
        }}>
        {label}: {children}
      </Typography>
    )
  }

  const handleKeyUp = (
    e: React.KeyboardEvent<HTMLDivElement>,
    source: string
  ): void => {
    if (e.key === 'Escape') {
      setValue(source, null)
    } else {
      const inputElement = e.target as HTMLInputElement
      const value = inputElement.value
      if (value) setValue(source, value)
    }
  }

  return (
    <>
      {/* the guidance sits beside the first fields, so that it doesn't push
          the rest of the form down */}
      <FlexBox
        sx={{
          alignItems: 'flex-start'
        }}>
        <Box sx={columnSx}>
          {heading}
          <AutocompleteInput
            TextFieldProps={{ ref: mediaTypeRef }}
            disabled={disabled}
            source='mediaType'
            choices={mediaTypes}
            sx={sx}
          />
          <TextInput
            multiline
            disabled={disabled}
            label='Consec/Sheets'
            source='consecSheets'
            sx={sx}
          />
        </Box>
        <Box sx={{ ...columnSx, alignSelf: 'flex-end' }}>
          {!(disabled === true) && <ConsecGuidance />}
        </Box>
      </FlexBox>
      <ProtectionBlockInputs<ItemCode, ItemCave, ItemHandling>
        isRemarksOpen={isRemarksOpen}
        disabled={disabled}
        markingSource='protectiveMarking'
        id={itemId}
        isEdit={isEdit}
        refTables={{
          catCave: constants.R_ITEMS_CAVE,
          catCode: constants.R_ITEMS_CODE,
          catHandle: constants.R_ITEMS_HANDLE
        }}
        resource={constants.R_ITEMS}
      />
      <FlexBox sx={{ alignItems: 'flex-start' }}>
        <DateTimeInput
          sx={sx}
          disabled={disabled}
          source='startDate'
          label='Start (<esc> to clear)'
          variant='outlined'
          onKeyUp={(e) => {
            handleKeyUp(e, 'startDate')
          }}
        />
        <DateTimeInput
          slotProps={{ input: { ref: dateRef } }}
          sx={sx}
          disabled={disabled}
          source='endDate'
          variant='outlined'
          label='End'
          onKeyUp={(e) => {
            handleKeyUp(e, 'endDate')
          }}
        />
        <ConditionalReferenceInput
          source='vaultLocation'
          reference={constants.R_VAULT_LOCATION}
          isEdit={isEdit}
        />
      </FlexBox>
      <FlexBox>
        <TextInput multiline disabled={disabled} source='remarks' sx={sx} />
        <TextInput
          multiline
          disabled={disabled}
          source='musterRemarks'
          sx={sx}
        />
      </FlexBox>
      <FlexBox style={{ justifyContent: 'space-between' }}>
        {(disabled ?? false) && (
          <>
            <ValueField label='Created'>
              <TextField<Item> source='createdAt' />
            </ValueField>
            <div>
              {'Batch: '}
              <SourceField<Item>
                link='show'
                source='batch'
                reference={R_BATCHES}
                sourceField='batchNumber'
                textProps={{
                  style: { color: 'blue' },
                  variant: 'subtitle1'
                }}
              />
            </div>
          </>
        )}
      </FlexBox>
    </>
  )
}

export default CoreForm

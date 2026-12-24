import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  type SxProps,
  Typography
} from '@mui/material'
import React, { Fragment, useEffect, useMemo, useState } from 'react'
import {
  Datagrid,
  FunctionField,
  List,
  TextField,
  useDataProvider,
  useGetIdentity,
  useListContext,
  type ListProps
} from 'react-admin'
import SourceField from '../../components/SourceField'
import * as constants from '../../constants'
import { DateTime } from 'luxon'
import { Download } from '@mui/icons-material'
import Printable from '../../components/Printable'
import FlexBox from '../../components/FlexBox'
import { batchReference, itemReference } from '../../utils/reference'
import { useConfigData } from '../../utils/useConfigData'
// More would take the browser too long to draw
const MAX_ITEMS = 1000

type Props = PartialBy<ListProps, 'children'> & {
  footer?: React.FunctionComponent
  headStyle?: Record<string, any>
}

interface Field {
  name: string
  label: string
}

type FieldType = Field & {
  type: 'text' | 'date'
}

type RefFieldType = Field & {
  source: string
  resource: string
  // for a value made of more than one field
  render?: (record: any) => string
}

interface FieldWithReferenceProps {
  field: RefFieldType
  value: string | number
}

interface FieldValueProps {
  field: FieldType
  value: string | number
}

const FieldValue = (props: Readonly<FieldValueProps>): React.ReactElement => {
  const {
    field: { label, type },
    value
  } = props

  return (
    <FlexBox
      sx={{
        columnGap: '5px'
      }}>
      <Typography
        sx={{
          fontWeight: 700
        }}>
        {label}:
      </Typography>
      <Typography>
        {type === 'date'
          ? DateTime.fromISO(value as string).toFormat('dd/MM/yyyy, hh:mm:ss')
          : value}
      </Typography>
    </FlexBox>
  )
}

const FieldWithReference = (
  props: Readonly<FieldWithReferenceProps>
): React.ReactElement => {
  const {
    field: { source, label, resource, name, render }
  } = props

  const dataProvider = useDataProvider()
  const [value, setValue] = useState('')

  const id: string | number = props.value
  useEffect(() => {
    dataProvider
      .getOne(resource, { id })
      .then(({ data }) => {
        setValue(render?.(data) ?? data[source])
      })
      .catch(console.log)
  }, [id])

  return <FieldValue field={{ type: 'text', label, name }} value={value} />
}

/** Says so when a printed list is not the whole list. */
const IncompleteWarning = (): React.ReactElement | null => {
  const { data, total } = useListContext<Item>()
  if (data === undefined || total === undefined || total <= data.length) {
    return null
  }
  return (
    <Alert severity='warning' variant='outlined' sx={{ margin: '16px' }}>
      This list is not complete. It has only the first{' '}
      {data.length.toLocaleString('en-GB')} of {total.toLocaleString('en-GB')}{' '}
      items.
    </Alert>
  )
}

export default function ItemsReport(
  props: Readonly<Props & SxProps>
): React.ReactElement {
  const { footer, children, headStyle = {}, sx = {}, ...rest } = props
  return (
    <List
      resource={constants.R_RICH_ITEMS}
      pagination={false}
      actions={false}
      sx={{ margin: '20px 0' }}
      perPage={MAX_ITEMS}
      disableSyncWithLocation
      {...rest}>
      <Typography
        variant='h6'
        {...headStyle}
        sx={[
          {
            margin: '16px'
          },
          ...(Array.isArray(headStyle.sx) ? headStyle.sx : [headStyle.sx])
        ]}>
        Items:
      </Typography>
      <IncompleteWarning />

      <Datagrid bulkActionButtons={false} rowClick={false} sx={sx}>
        {children !== undefined ? (
          children
        ) : (
          <>
            <FunctionField<RichItem>
              source='itemNumber'
              label='Item Number'
              render={itemReference}
            />
            <SourceField<Item>
              link='show'
              source='mediaType'
              reference={constants.R_MEDIA_TYPE}
              label='Media type'
            />
            <SourceField<Item>
              source='vaultLocation'
              reference='vaultLocation'
            />
          </>
        )}
      </Datagrid>
      {footer !== undefined && React.createElement(footer)}
    </List>
  )
}
const fields: FieldType[] = [
  {
    name: 'mediaType',
    label: 'Media Type',
    type: 'text'
  },
  {
    name: 'startDate',
    label: 'Start',
    type: 'date'
  },
  {
    name: 'endDate',
    label: 'End',
    type: 'date'
  },
  {
    name: 'remarks',
    label: 'Remarks',
    type: 'text'
  },
  {
    name: 'itemNumber',
    label: 'Reference',
    type: 'text'
  }
]

export function ItemAssetReport(props: Readonly<Props>): React.ReactElement {
  const { filterValues } = useListContext()
  const [open, setOpen] = useState(false)

  const filters: Record<keyof Item, any> = {
    ...filterValues,
    ...props.filterDefaultValues
  }

  const { data } = useGetIdentity()
  const configDate = useConfigData()

  const referenceFields: RefFieldType[] = [
    {
      name: 'vaultLocation',
      resource: constants.R_VAULT_LOCATION,
      source: 'name',
      label: 'Vault Location'
    },
    {
      name: 'createdBy_eq',
      resource: constants.R_USERS,
      source: 'name',
      label: 'Created By'
    },
    {
      name: 'createdBy',
      resource: constants.R_USERS,
      source: 'name',
      label: 'Created By'
    },
    {
      name: 'protectiveMarking',
      resource: constants.R_PROTECTIVE_MARKING,
      source: 'name',
      label: 'Protective Marking'
    },
    {
      name: 'batch',
      resource: constants.R_BATCHES,
      source: 'batchNumber',
      render: batchReference,
      label: 'Batch'
    },
    {
      name: 'project',
      resource: constants.R_PROJECTS,
      source: 'name',
      label: configDate?.projectName ?? 'Default Label'
    },
    {
      name: 'platform',
      resource: constants.R_PLATFORMS,
      source: 'name',
      label: 'Platform'
    }
  ]

  const handleOpen = (open: boolean) => () => {
    setOpen(open)
  }

  const appliedFilters: React.ReactElement[] = useMemo(() => {
    return Object.entries(filters).map(
      (entry: [string, any]): React.ReactElement => {
        const [key, value] = entry
        if (value === null) return <Fragment key={key}></Fragment>

        const referenceField = referenceFields.find(
          (field: RefFieldType) => field.name === key
        )
        if (referenceField !== undefined)
          return (
            <FieldWithReference
              key={key}
              field={referenceField}
              value={value}
            />
          )

        const fieldValue = fields.find((field: FieldType) => field.name === key)

        if (fieldValue !== undefined)
          return <FieldValue key={key} field={fieldValue} value={value} />

        return <Fragment key={key}></Fragment>
      }
    )
  }, [filters])

  return (
    <>
      <Button
        startIcon={<Download />}
        sx={{ lineHeight: '1.5' }}
        size='small'
        onClick={handleOpen(true)}>
        Asset Report
      </Button>
      <Printable open={open} onClose={handleOpen(false)}>
        <Box
          sx={{
            padding: '20px'
          }}>
          <Typography
            variant='h4'
            sx={{
              textAlign: 'center',
              margin: '10px'
            }}>
            VAL Asset Report
          </Typography>
          <Card>
            <CardContent>
              <FieldValue
                field={{ label: 'User', type: 'text', name: '' }}
                value={data?.fullName ?? ''}
              />
              {Object.values(filters).some((value) => value !== null) && (
                <>
                  <Typography sx={{ display: 'block', fontWeight: 700 }}>
                    Filters
                  </Typography>
                  <Box
                    sx={{
                      marginLeft: 2.5
                    }}>
                    {appliedFilters}
                  </Box>
                </>
              )}
              <FieldValue
                field={{ label: 'Time', name: '', type: 'date' }}
                value={new Date().toISOString()}
              />
            </CardContent>
          </Card>
          <ItemsReport filter={filters} {...props}>
            <FunctionField<RichItem>
              source='itemNumber'
              label='Item Number'
              render={itemReference}
            />
            <SourceField<Item>
              link='show'
              source='mediaType'
              reference={constants.R_MEDIA_TYPE}
              label='Media type'
            />{' '}
            <TextField<Item> source='remarks' label='Remark' />
            <TextField<Item> source='consecSheets' label='Consec/Sheets' />
          </ItemsReport>
        </Box>
      </Printable>
    </>
  )
}

import { type RaRecord, useGetList } from 'react-admin'
import { useParams } from 'react-router-dom'
import { Typography, Box, Chip } from '@mui/material'

interface RefTableFieldWithLabelProps<
  T extends RaRecord,
  ResourceType extends RaRecord
> {
  label: string
  reference: string
  resourceTable: string
  multiple?: boolean
  labelField: keyof T
  resource: keyof ResourceType
}

export default function RefTableFieldWithLabel<
  T extends RaRecord,
  ResourceType extends RaRecord
>(
  props: Readonly<RefTableFieldWithLabelProps<T, ResourceType>>
): React.ReactElement {
  const {
    label,
    reference,
    resourceTable,
    multiple = false,
    labelField,
    resource
  } = props

  const { data: referenceData = [] } = useGetList<T>(reference)
  const { id } = useParams()

  const { data = [], isPending } = useGetList<ResourceType>(resourceTable, {
    [resource]: id
  })

  if (isPending) return <></>

  return (
    <Box>
      <Typography
        sx={{
          fontWeight: 'bold',
          minWidth: '300px'
        }}>
        {label}
      </Typography>
      <>
        {data?.map((item: ResourceType) => {
          const { id, [labelField]: fieldId } = item
          const value = referenceData?.find(
            (item: T) => item.id === fieldId
          )?.name
          return multiple ? (
            <Chip sx={{ marginRight: 0.4 }} key={id} label={`${value}`} />
          ) : (
            <Typography key={id}>{value}</Typography>
          )
        })}
      </>
    </Box>
  )
}

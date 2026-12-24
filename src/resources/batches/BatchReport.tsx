import { Box, Typography } from '@mui/material'
import type React from 'react'
import { Show, SimpleShowLayout, DateField, FunctionField } from 'react-admin'
import SourceField from '../../components/SourceField'
import * as constants from '../../constants'
import { batchReference } from '../../utils/reference'
import ItemsReport from '../items/ItemsReport'
import { useConfigData } from '../../utils/useConfigData'

interface Props {
  batch: Batch['id']
}

export default function BatchReport(
  props: Readonly<Props>
): React.ReactElement {
  const { batch } = props
  const configData = useConfigData()

  return (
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
        Batch Report
      </Typography>

      <Show actions={false} resource={constants.R_BATCHES} id={batch}>
        <Typography
          variant='h6'
          sx={{
            margin: '16px'
          }}>
          Batch details:
        </Typography>
        <SimpleShowLayout>
          <FunctionField<Batch>
            source='batchNumber'
            label='Batch number'
            render={batchReference}
          />
          <DateField<Batch> source='createdAt' />
          <SourceField<Batch>
            source='project'
            reference={constants.R_PROJECTS}
            label={configData?.projectName}
          />
          <SourceField<Batch>
            source='platform'
            reference={constants.R_PLATFORMS}
          />
        </SimpleShowLayout>
      </Show>

      <ItemsReport storeKey='batch-report-items' filter={{ batch }} />
    </Box>
  )
}

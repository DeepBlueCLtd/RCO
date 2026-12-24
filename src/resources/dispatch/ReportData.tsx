import { FunctionField, Show, TextField } from 'react-admin'
import FieldWithLabel from '../../components/FieldWithLabel'
import { Typography } from '@mui/material'
import ItemsReport from '../items/ItemsReport'
import SourceField from '../../components/SourceField'
import * as constants from '../../constants'
import { useParams } from 'react-router-dom'
import { Box } from '@mui/system'
import FlexBox from '../../components/FlexBox'
import { itemReference } from '../../utils/reference'
import { useConfigData } from '../../utils/useConfigData'

const DispatchDetail = (): React.ReactElement => {
  const configData = useConfigData()

  return (
    <Show component={'div'} actions={<></>} sx={{ marginBottom: '10px' }}>
      <Box
        sx={{
          fontWeight: 'bold',
          fontSize: '1rem'
        }}>
        <Typography
          sx={{
            fontWeight: 'bold',
            display: 'inline',
            fontSize: '1rem'
          }}>
          Serial No.:{' '}
        </Typography>
        <FunctionField<Dispatch>
          render={(record) => {
            return `${configData?.reportPrefix}/${record.name}`
          }}
        />
      </Box>
      <Box
        sx={{
          fontWeight: 'bold',
          fontSize: '1rem'
        }}>
        <Typography
          sx={{
            fontWeight: 'bold',
            display: 'inline',
            fontSize: '1rem'
          }}>
          Date:{' '}
        </Typography>
        <Typography component='span' sx={{ fontSize: '1rem' }}>
          {new Date().toLocaleDateString('en-GB', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </Typography>
      </Box>
      <Box
        sx={{
          fontWeight: 'bold',
          fontSize: '1rem'
        }}>
        <Typography
          sx={{
            fontWeight: 'bold',
            fontSize: '1rem'
          }}>
          From:
          <span style={{ fontSize: '1rem', fontWeight: 'normal' }}>
            &nbsp;{configData?.fromAddress}
          </span>
        </Typography>
      </Box>
      <Box
        sx={{
          fontWeight: 'bold',
          fontSize: '1rem'
        }}>
        <Typography
          sx={{
            fontWeight: 'bold',
            display: 'inline',
            fontSize: '1rem'
          }}>
          To:{' '}
        </Typography>
        <FunctionField<Dispatch>
          render={(record) => {
            return record.toName
          }}
        />
      </Box>
      <FieldWithLabel<Dispatch>
        sourceField='fullAddress'
        label='Address'
        source='toAddress'
        reference={constants.R_ADDRESSES}
        textProps={{ variant: 'h6', sx: { fontSize: '1rem' } }}
      />
    </Show>
  )
}

const ItemListBox = (): React.ReactElement => {
  const { id } = useParams()
  return (
    <>
      <Typography
        sx={{
          textDecoration: 'underline',
          textAlign: 'center',
          marginBottom: 5
        }}>
        DETAILS OF ITEMS TRANSMITTED
      </Typography>
      <ItemsReport
        filter={{
          dispatchJob: id
        }}>
        <FunctionField<RichItem>
          source='itemNumber'
          label='Item number'
          render={itemReference}
        />
        <SourceField<Item>
          link='show'
          source='mediaType'
          reference={constants.R_MEDIA_TYPE}
          label='Media type'
        />
        <TextField<Item> source='consecSheets' label='Consec/Sheets' />
        <SourceField<Item>
          reference={constants.R_PROTECTIVE_MARKING}
          source='protectiveMarking'
          label='Prot Mk'
        />
      </ItemsReport>
    </>
  )
}

const SignatureBox = (): React.ReactElement => {
  return (
    <Box>
      <Typography
        align='center'
        sx={{
          textDecoration: 'underline',
          marginBottom: 5
        }}>
        PLEASE SIGN AND RETURN IMMEDIATELY
      </Typography>
      <FlexBox
        sx={{
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 1
        }}>
        <Typography>
          SIGNED
          ....................................................................
        </Typography>
        <Typography>
          NAME (IN BLOCK
          LETTERS)....................................................................
        </Typography>
        <Typography>
          DATE
          ....................................................................
        </Typography>
      </FlexBox>
    </Box>
  )
}

interface ReportDataType {
  title?: string
}

export default function ReportData({
  title
}: Readonly<ReportDataType>): React.ReactElement {
  return (
    <Box
      sx={{
        padding: '20px'
      }}>
      <Typography
        variant='h6'
        align='center'
        sx={{
          margin: '10px',
          textDecoration: 'underline'
        }}>
        {title !== undefined ? title : 'RECEIPT NOTE'}
      </Typography>
      <DispatchDetail />
      <ItemListBox />
      <SignatureBox />
    </Box>
  )
}

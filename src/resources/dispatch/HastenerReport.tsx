import { Typography } from '@mui/material'
import Printable from '../../components/Printable'
import ReportData from './ReportData'
import { Box } from '@mui/system'
import { Show, useRecordContext } from 'react-admin'
import type { DestructionModal } from './DispatchShow'

const BottomText = (): React.ReactElement => {
  const dispatchedAt = useRecordContext<Dispatch>()?.dispatchedAt

  return (
    <Typography
      sx={{
        padding: '20px'
      }}>
      As addressee for this material, you should have received an original
      receipt note (dated {dispatchedAt}) with the documents sent. You are
      required to confirm receipt within 10 working days.
    </Typography>
  )
}

interface Props {
  open: boolean
  handleOpen: (name: DestructionModal) => void
  onPrint?: () => void
}
export default function HastenerReport(
  props: Readonly<Props>
): React.ReactElement {
  const { open, handleOpen, onPrint } = props
  const title = 'Hastener Receipt Note'

  return (
    <Printable
      open={open}
      onClose={() => {
        handleOpen('')
      }}
      onPrint={onPrint}>
      <Box>
        <ReportData title={title} />
        <Show component={'div'} actions={<></>}>
          <BottomText />
        </Show>
      </Box>
    </Printable>
  )
}

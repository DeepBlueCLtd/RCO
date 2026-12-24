import { Box, Button, Typography } from '@mui/material'
import FlexBox from '../../components/FlexBox'
import { useDataProvider, useNotify } from 'react-admin'
import type React from 'react'
import useAudit from '../../hooks/useAudit'
import useOneAtATime from '../../hooks/useOneAtATime'
import {
  removeItemsFromDestruction,
  type NotifyFunction,
  type DataProvider
} from './item-operations'

interface Props {
  onClose: () => void
  successCallback: () => void
  ids: number[]
  data: Item[]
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

export default function DestroyRestoreItems(
  props: Readonly<Props>
): React.ReactElement {
  const { onClose, successCallback, ids, data } = props

  const dataProvider = useDataProvider()
  const notify = useNotify()
  const audit = useAudit()
  const oneAtATime = useOneAtATime()

  const onRemove = async (): Promise<void> => {
    await removeItemsFromDestruction(
      data,
      ids,
      dataProvider as DataProvider,
      audit,
      notify as NotifyFunction
    )
    successCallback()
  }

  return (
    <Box sx={style}>
      <Typography
        variant='h6'
        sx={{
          marginY: 2
        }}>
        Remove {ids.length} items from destruction
      </Typography>
      <FlexBox>
        <Button
          onClick={() => {
            void oneAtATime(onRemove)
          }}
          variant='contained'>
          Remove
        </Button>
        <Button onClick={onClose} variant='outlined'>
          Cancel
        </Button>
      </FlexBox>
    </Box>
  )
}

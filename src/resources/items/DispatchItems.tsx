import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography
} from '@mui/material'
import FlexBox from '../../components/FlexBox'
import { useDataProvider, useNotify } from 'react-admin'
import * as constants from '../../constants'
import type React from 'react'
import { useEffect, useState } from 'react'
import useAudit from '../../hooks/useAudit'
import useCheckAvailable from '../../hooks/useCheckAvailable'
import useOneAtATime from '../../hooks/useOneAtATime'
import {
  addItemsToDispatch,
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

export default function DispatchItems(
  props: Readonly<Props>
): React.ReactElement {
  const { onClose, successCallback, ids, data } = props

  const dataProvider = useDataProvider()
  const notify = useNotify()
  const audit = useAudit()
  const checkAvailable = useCheckAvailable()
  const oneAtATime = useOneAtATime()

  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState<Dispatch[]>([])

  const [dispatchId, setDispatchId] = useState<number | string>()

  useEffect(() => {
    setLoading(true)
    const nullFilter = process.env.MOCK ? 'null' : null
    dataProvider
      .getList<Dispatch>(constants.R_DISPATCH, {
        filter: { dispatchedAt: nullFilter },
        sort: { field: 'id', order: 'ASC' },
        pagination: {
          page: 1,
          perPage: 1000
        }
      })
      .then(({ data }) => {
        // staff choose, unless there is only one: the first may be wrong
        if (data.length === 1) setDispatchId(String(data[0].id))
        setItems(data)
      })
      .catch(console.log)
      .finally(() => {
        setLoading(false)
      })
  }, [])

  const onAddToDispatch = async (): Promise<void> => {
    const { id: dispatchJobId } = items.find(
      (job) => job.id === parseInt(dispatchId as string)
    ) ?? {
      name: undefined
    }

    if (dispatchId !== undefined && dispatchJobId) {
      if (!(await checkAvailable(ids))) {
        onClose()
        return
      }
      await addItemsToDispatch(
        data,
        ids,
        dispatchJobId,
        dataProvider as DataProvider,
        audit,
        notify as NotifyFunction
      )
      successCallback()
    }
  }
  const label = 'Dispatch'

  if (typeof loading === 'boolean' && loading) return <></>

  return (
    <Box sx={style}>
      <Typography variant='h6'>
        Add {ids.length} {ids.length === 1 ? 'item' : 'items'} to a dispatch
      </Typography>
      <Box>
        {items.length === 0 ? (
          <Typography
            sx={{
              marginY: 3
            }}>
            There is no open dispatch. Create one first.
          </Typography>
        ) : (
          <FormControl sx={{ width: '100%', margin: '25px 0' }}>
            <InputLabel>{label}</InputLabel>
            <Select
              value={String(dispatchId ?? '')}
              onChange={(event) => {
                setDispatchId(event.target.value)
              }}
              label={label}>
              {items.map((item) => (
                <MenuItem key={item.id} value={String(item.id)}>
                  {item.name}-{item.toName}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      </Box>
      <FlexBox>
        <Button
          disabled={dispatchId === undefined}
          onClick={() => {
            void oneAtATime(onAddToDispatch)
          }}
          variant='contained'>
          Add
        </Button>
        <Button onClick={onClose} variant='outlined'>
          Cancel
        </Button>
      </FlexBox>
    </Box>
  )
}

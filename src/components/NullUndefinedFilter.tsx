import { Chip } from '@mui/material'
import { useEffect } from 'react'
import { useListContext } from 'react-admin'

interface Props {
  label: string
  source: string
  /** The opposite filter: both together would match nothing */
  opposite?: string
}

const NullUndefinedFilter = (props: Readonly<Props>): React.ReactElement => {
  const { label, source, opposite = '' } = props
  const { setFilters, displayedFilters, filterValues } = useListContext()

  useEffect(() => {
    const { [opposite]: _value, ...otherValues } = filterValues
    const { [opposite]: _shown, ...otherFilters } = displayedFilters
    setFilters(
      {
        ...otherValues,
        // NOTE: react-admin doesn't re-query backend if right-hand value is null
        [source]: process.env.MOCK ? 'null' : 'dummy'
      },
      otherFilters
    )
  }, [])
  return <Chip sx={{ marginBottom: 1 }} label={label} />
}

export default NullUndefinedFilter

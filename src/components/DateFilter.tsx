import { FormControl, InputLabel, MenuItem, Select } from '@mui/material'
import { type ReactElement, useEffect, useRef } from 'react'
import { useListContext } from 'react-admin'
import { DateTime } from 'luxon'

type Values = 'today' | 'past_week' | 'past_month' | 'past_year' | ''

const items: Array<{ value: Values; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'past_week', label: 'Past week' },
  { value: 'past_month', label: 'Past month' },
  { value: 'past_year', label: 'Past year' }
]

interface Props {
  label?: string
  source: string
  format?: string
}

interface Filter {
  key: string
  value?: string
}

const getFilter = (value: Values, source: string, format: string): Filter[] => {
  const minusFromNow = (unit: 'week' | 'month' | 'year'): string => {
    const now = DateTime.now()
    return formatter(now.minus({ [unit]: 1 }))
  }

  const formatter = (dateObj: DateTime): string => {
    const formattedDate =
      format === 'iso' && value !== 'today'
        ? dateObj.toJSDate().toISOString()
        : dateObj.toFormat(format)
    return formattedDate
  }

  const gteKeyName = `${source}_gte`
  const lteKeyName = `${source}_lte`

  const resetTodayFilter: Filter = { key: source, value: undefined }
  const resetGTFilter: Filter = { key: gteKeyName, value: undefined }
  const resetLTFilter: Filter = { key: lteKeyName, value: undefined }

  switch (value) {
    case 'today':
      return [
        resetTodayFilter,
        {
          key: lteKeyName,
          value: DateTime.now().endOf('day').toISO() ?? ''
        },
        {
          key: gteKeyName,
          value: DateTime.now().startOf('day').toISO() ?? ''
        }
      ]
    case 'past_week':
      return [
        resetTodayFilter,
        {
          key: lteKeyName,
          value: DateTime.now().endOf('day').toISO() ?? ''
        },
        {
          key: gteKeyName,
          value: minusFromNow('week')
        }
      ]
    case 'past_month':
      return [
        resetTodayFilter,
        {
          key: lteKeyName,
          value: DateTime.now().endOf('day').toISO() ?? ''
        },
        {
          key: gteKeyName,
          value: minusFromNow('month')
        }
      ]
    case 'past_year':
      return [
        resetTodayFilter,
        {
          key: lteKeyName,
          value: DateTime.now().endOf('day').toISO() ?? ''
        },
        {
          key: gteKeyName,
          value: minusFromNow('year')
        }
      ]
    default:
      return [resetTodayFilter, resetLTFilter, resetGTFilter]
  }
}

const useResetFilter = (source: string): void => {
  const { setFilters, displayedFilters, filterValues } = useListContext()
  const displayed = displayedFilters?.[source] !== undefined
  const wasDisplayed = useRef(displayed)

  useEffect(() => {
    // only when it is removed: the list may have other filters on the same date
    if (wasDisplayed.current && !displayed) {
      const {
        [`${source}_lte`]: _,
        [`${source}_gte`]: __,
        ...rest
      } = filterValues
      setFilters(rest, displayedFilters)
    }
    wasDisplayed.current = displayed
  }, [displayed])
}

/** The choice that gave these dates, which are all that the list keeps. */
const getValue = (from?: string, to?: string): Values => {
  if (!from || !to) return ''
  // whole days, as the past ones may start at midnight
  const days = DateTime.fromISO(to).diff(DateTime.fromISO(from), 'days').days
  if (days <= 1.1) return 'today'
  if (days <= 9) return 'past_week'
  if (days <= 33) return 'past_month'
  return 'past_year'
}

export function ResetDateFilter(props: Readonly<Props>): ReactElement {
  useResetFilter(props.source)
  return <></>
}

export default function DateFilter(props: Readonly<Props>): ReactElement {
  const { label, source, format = 'yyyy-LL-dd' } = props
  const { setFilters, filterValues, displayedFilters } = useListContext()
  const value = getValue(
    filterValues[`${source}_gte`],
    filterValues[`${source}_lte`]
  )

  const apply = (choice: Values): void => {
    const filters = getFilter(choice, source, format)
    setFilters(
      {
        ...filterValues,
        ...Object.fromEntries(filters.map(({ key, value }) => [key, value]))
      },
      displayedFilters
    )
  }

  // the list remembers its filters, so these dates may be from an earlier day
  useEffect(() => {
    const to = filterValues[`${source}_lte`]
    if (value && !DateTime.fromISO(to).hasSame(DateTime.now(), 'day')) {
      apply(value)
    }
  }, [])

  return (
    <FormControl sx={{ width: '164px' }}>
      <InputLabel id={source}>{label}</InputLabel>
      <Select
        value={value}
        onChange={(event) => {
          apply(event.target.value)
        }}
        name={source}
        labelId={source}
        label={label}>
        {items.map((item) => (
          <MenuItem key={item.value} value={item.value}>
            {item.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}

import type React from 'react'
import { useEffect } from 'react'
import { useListContext, type DateInputProps, DateTimeInput } from 'react-admin'
import FlexBox from './FlexBox'

interface Props {
  startSource: string
  endSource: string
  startLabel?: string
  endLabel?: string
}

interface ResetFilterProps {
  source: string
  startSource: string
  endSource: string
}

const useResetFilter = (
  source: string,
  startSource: string,
  endSource: string
): void => {
  const { setFilters, filterValues, displayedFilters } = useListContext()
  useEffect(() => {
    const filterRemoved = Boolean(
      displayedFilters?.[source] === undefined &&
        (filterValues?.[startSource] || filterValues?.[endSource])
    )

    if (filterRemoved) {
      setFilters(
        {
          ...filterValues,
          [startSource]: undefined,
          [endSource]: undefined
        },
        displayedFilters
      )
    }
  }, [displayedFilters])
}

export function ResetDateRangeFilter(
  props: Readonly<ResetFilterProps>
): React.ReactElement {
  const { source, startSource, endSource } = props
  useResetFilter(source, startSource, endSource)
  return <></>
}

const DateRangePicker = (
  props: Readonly<Props & DateInputProps>
): React.ReactElement => {
  const { startSource, endSource, startLabel, endLabel } = props
  const { setFilters, filterValues, displayedFilters } = useListContext()

  const startChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const value = new Date(event.target.value).toISOString()
    // typed: one request once typing stops (react-admin 5 no longer debounces)
    setFilters(
      { ...filterValues, [startSource]: value },
      displayedFilters,
      true
    )
  }

  const endChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const value = new Date(event.target.value).toISOString()
    setFilters({ ...filterValues, [endSource]: value }, displayedFilters, true)
  }

  return (
    <FlexBox>
      <DateTimeInput
        onChange={startChange}
        label={startLabel ?? ''}
        source={startSource}
      />
      <DateTimeInput
        onChange={endChange}
        label={endLabel ?? ''}
        source={endSource}
      />
    </FlexBox>
  )
}

export default DateRangePicker

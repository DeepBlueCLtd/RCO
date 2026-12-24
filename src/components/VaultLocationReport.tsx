import {
  Box,
  Table,
  Typography,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  TableFooter
} from '@mui/material'
import { type ReactElement, useEffect, useState } from 'react'
import {
  type ListProps,
  FunctionField,
  TextField,
  useDataProvider,
  useListContext,
  Count,
  useGetList
} from 'react-admin'
import ItemsReport from '../resources/items/ItemsReport'
import Printable from './Printable'
import * as constants from '../constants'
import SourceField from './SourceField'
import { DateTime } from 'luxon'
import ReportSignature from './ReportSignature'
import React from 'react'
import { itemReference } from '../utils/reference'
import { useConfigData } from '../utils/useConfigData'

type ReferenceItemById = Record<number, IntegerReferenceItem>
interface Result {
  name: string
  count: number
}

type filterType = Record<string, string | null>

function ProtectiveMarking({
  filter
}: Readonly<{
  filter: filterType
}>): React.ReactElement {
  const { data = [], isPending } = useGetList<Item>(constants.R_ITEMS, {
    filter,
    pagination: { page: 1, perPage: 1000 }
  })
  const dataProvider = useDataProvider()
  const [result, setResult] = useState<Result[]>([])
  const sx = { padding: '3px' }

  const getTableData = async (): Promise<void> => {
    const items: Record<number, number> = {}
    data.forEach((item) => {
      const count = items[item.protectiveMarking]
      if (typeof count !== 'number') {
        items[item.protectiveMarking] = 1
      } else {
        items[item.protectiveMarking] = count + 1
      }
    })
    const { data: protectiveMarkings } =
      await dataProvider.getMany<IntegerReferenceItem>(
        constants.R_PROTECTIVE_MARKING,
        {
          ids: Object.keys(items).map(Number)
        }
      )
    const protectiveMarkingById: ReferenceItemById = {}

    protectiveMarkings.forEach((protectiveMarking) => {
      protectiveMarkingById[protectiveMarking.id] = protectiveMarking
    })

    const result: Result[] = []

    Object.keys(items).forEach((itemKey: string) => {
      const key = Number(itemKey)
      const { name } = protectiveMarkingById[key]
      result.push({ name, count: items[key] })
    })

    setResult(result)
  }

  useEffect(() => {
    getTableData().catch(console.log)
  }, [isPending])

  return (
    <Box
      sx={{
        width: 300,
        marginLeft: 'auto',
        marginTop: 1,
        marginBottom: 2
      }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell sx={sx}>PM</TableCell>
            <TableCell sx={sx}>Count</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {result.map((item) => (
            <TableRow key={item.name}>
              <TableCell sx={sx}>{item.name}</TableCell>
              <TableCell sx={sx}>{item.count}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

type Props = PartialBy<ListProps, 'children'> & {
  open: any
  handleOpen: any
}

export const Header = ({
  configData
}: Readonly<{
  configData: ConfigData | undefined
}>): React.ReactElement => {
  return (
    <Box
      sx={{
        textAlign: 'center',
        marginBottom: 2,
        marginLeft: '15px'
      }}>
      <Typography variant='caption'>{configData?.headerMarking}</Typography>
    </Box>
  )
}

export const Footer = ({
  configData
}: Readonly<{
  configData: ConfigData | undefined
}>): React.ReactElement => {
  return (
    <Box
      sx={{
        textAlign: 'center',
        zIndex: 999,
        position: 'fixed',
        bottom: 1,
        left: 0,
        right: 0
      }}>
      <Typography variant='caption'>{configData?.headerMarking}</Typography>
    </Box>
  )
}

export default function VaultLocationReport(
  props: Readonly<Props>
): ReactElement {
  const { open, handleOpen } = props
  const { selectedIds } = useListContext()
  const [locations, setLocations] = useState<ReferenceItemById>()
  const dataProvider = useDataProvider()
  const configData = useConfigData()

  useEffect(() => {
    dataProvider
      .getList<IntegerReferenceItem>(constants.R_VAULT_LOCATION, {
        sort: { field: 'id', order: 'ASC' },
        pagination: { page: 1, perPage: 1000 },
        filter: { id: selectedIds }
      })
      .then(({ data }) => {
        const locations: ReferenceItemById = {}
        data.forEach((location) => {
          const { id } = location
          locations[id] = location
        })
        setLocations(locations)
      })
      .catch(console.log)
  }, [selectedIds.length])

  return (
    <>
      <Printable open={open} onClose={handleOpen(false)}>
        <>
          {selectedIds.map((id, index) => {
            const filter = {
              vaultLocation: id,
              loanedTo: null,
              dispatchedDate: null,
              destructionDate: null
            }
            return (
              <React.Fragment key={id}>
                <Table>
                  <TableHead>
                    <Header configData={configData} />
                  </TableHead>
                  <TableBody>
                    <Box
                      key={id}
                      sx={{
                        padding: '20px'
                      }}>
                      <Typography
                        variant='h4'
                        sx={{
                          textAlign: 'center',
                          margin: '10px'
                        }}>
                        VAL - Location Muster List
                      </Typography>
                      <Typography
                        variant='h5'
                        sx={{
                          textAlign: 'center',
                          margin: '10px'
                        }}>
                        100% Muster List for {locations?.[id]?.name}, printed{' '}
                        {DateTime.fromISO(new Date().toISOString()).toFormat(
                          'dd/MMM/yyyy HH:mm'
                        )}{' '}
                        ,
                        <Count
                          resource={constants.R_ITEMS}
                          sx={{ fontSize: '1.5rem' }}
                          filter={filter}
                        />{' '}
                        items
                      </Typography>
                      <ItemsReport filter={filter} {...props}>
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
                        <TextField<Item>
                          source='consecSheets'
                          label='Consec/Sheets'
                        />
                        <SourceField<Item>
                          source='protectiveMarking'
                          reference={constants.R_PROTECTIVE_MARKING}
                        />
                        <TextField<Item>
                          source='musterRemarks'
                          label='Muster remarks'
                        />
                      </ItemsReport>
                      <ReportSignature>
                        <Count resource={constants.R_ITEMS} filter={filter} />
                      </ReportSignature>
                    </Box>
                    <ProtectiveMarking filter={filter} />
                  </TableBody>
                  <TableFooter>
                    <Footer configData={configData} />
                  </TableFooter>
                </Table>
                {selectedIds.length !== index + 1 && (
                  <div className='pagebreak' />
                )}
              </React.Fragment>
            )
          })}
        </>
      </Printable>
    </>
  )
}

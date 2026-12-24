import type React from 'react'
import { useState } from 'react'
import {
  BooleanField,
  CreateButton,
  FilterButton,
  FunctionField,
  List,
  SearchInput,
  TextField,
  TopToolbar,
  useListContext,
  useRedirect
} from 'react-admin'
import FlexBox from '../../components/FlexBox'
import VaultLocationReport from '../../components/VaultLocationReport'
import * as constants from '../../constants'
import { Button } from '@mui/material'
import { Article } from '@mui/icons-material'
import DatagridConfigurableWithShow from '../../components/DatagridConfigurableWithShow'
import HistoryButton from '../../components/HistoryButton'
import { ActiveFilter } from '../platforms/PlatformList'
import PageHeading from '../../components/PageHeading'
import Reason from '../../components/Reason'
import useCanAccess from '../../hooks/useCanAccess'

const filters = [
  <SearchInput source='q' key='q' alwaysOn />,
  <ActiveFilter source='active' key='active' label='Active' />
]

interface ListActionType {
  hasWriteAccess: boolean
}

const ListActions = ({
  hasWriteAccess
}: Readonly<ListActionType>): React.ReactElement => (
  <TopToolbar>
    {hasWriteAccess && <CreateButton />}
    <FilterButton />
  </TopToolbar>
)

export default function VaultLocationList(): React.ReactElement {
  const [openMusterList, setOpenMusterList] = useState(false)
  const redirect = useRedirect()

  const { hasAccess } = useCanAccess()

  const hasWriteAccess = hasAccess(constants.R_VAULT_LOCATION, { write: true })

  const handleOpen = (open: boolean) => () => {
    setOpenMusterList(open)
  }

  const BulkActions = (): React.ReactElement => {
    const { selectedIds } = useListContext()
    return (
      <>
        <FlexBox>
          <Reason
            why={selectedIds.length === 0 ? 'Tick some rows first' : undefined}>
            <Button
              disabled={selectedIds.length === 0}
              startIcon={<Article />}
              sx={{ lineHeight: '1.5' }}
              size='small'
              onClick={handleOpen(true)}>
              Location Muster List
            </Button>
          </Reason>
        </FlexBox>
      </>
    )
  }
  return (
    <List
      perPage={25}
      actions={<ListActions hasWriteAccess={hasWriteAccess} />}
      filters={filters}
      filterDefaultValues={{ active: true }}>
      <PageHeading title='Vault Locations' />
      <DatagridConfigurableWithShow
        resource={constants.R_VAULT_LOCATION}
        bulkActionButtons={<BulkActions />}>
        <TextField<VaultLocation> source='id' label='ID' />
        <TextField<VaultLocation> source='name' label='Name' />

        <BooleanField<VaultLocation>
          source='active'
          label='Active Vault Location'
          looseValue
        />
        <FunctionField<VaultLocation>
          label='History'
          render={(record: IntegerReferenceItem) => {
            return (
              <HistoryButton
                onClick={(e) => {
                  e.stopPropagation()
                  redirect(
                    `/audit?filter=${JSON.stringify({
                      dataId: record.id,
                      resource: constants.R_VAULT_LOCATION
                    })}`
                  )
                }}
              />
            )
          }}
        />
      </DatagridConfigurableWithShow>
      <VaultLocationReport open={openMusterList} handleOpen={handleOpen} />
    </List>
  )
}

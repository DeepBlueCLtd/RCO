import {
  DeleteSweep as DeleteSweepIcon,
  RestoreFromTrash
} from '@mui/icons-material'
import {
  FilterButton,
  List,
  type ListProps,
  SearchInput,
  SelectColumnsButton,
  TextInput,
  useListContext,
  useRefresh,
  type SortPayload,
  type FilterPayload,
  type DatagridConfigurableProps,
  useDataProvider,
  useResourceDefinition,
  useNotify,
  useGetMany,
  Pagination,
  type SelectColumnsButtonProps,
  DateField,
  TextField,
  FunctionField
} from 'react-admin'
import ReferenceField from '../../components/ReferenceField'
import SourceInput from '../../components/SourceInput'
import * as constants from '../../constants'
import CreatedByMeFilter from '../../components/CreatedByMeFilter'
import { ItemAssetReport } from './ItemsReport'
import { Box, Modal, Typography } from '@mui/material'
import ActionButton from './ActionButton'
import { whyBlocked, type ItemAction } from './action-blocks'
import PageHeading from '../../components/PageHeading'
import type React from 'react'
import { useEffect, useState } from 'react'
import ChangeLocation from './ItemForm/ChangeLocation'
import DateFilter, { ResetDateFilter } from '../../components/DateFilter'
import LoanItemsListBulkActionButtons from './LoanItemsListBulkActionButtons'
import DateRangePicker, {
  ResetDateRangeFilter
} from '../../components/DateRangePicker'
import useCanAccess from '../../hooks/useCanAccess'
import DestroyItems from './DestroyItems'
import DestroyRestoreItems from './DestroyRestoreItems'
import useAudit from '../../hooks/useAudit'
import useOneAtATime from '../../hooks/useOneAtATime'
import BelowAppBar from '../../components/BelowAppBar'
import FiltersInView, {
  filtersInViewStyles
} from '../../components/FiltersInView'
import DatagridConfigurableWithShow from '../../components/DatagridConfigurableWithShow'
import DispatchItems from './DispatchItems'
import {
  removeItemsFromDispatch,
  returnItemsFromDispatch,
  type DataProvider,
  type NotifyFunction
} from './item-operations'
import StyledTopToolbar from '../../components/StyledTopToolbar'
import SourceField from '../../components/SourceField'
import { useLocation } from 'react-router-dom'
import useItemList from '../../hooks/useItemList'
import { useConfigData } from '../../utils/useConfigData'
import { batchReference, itemReference } from '../../utils/reference'
import NullUndefinedFilter from '../../components/NullUndefinedFilter'

/** Shown in place of the table, when a record holds no items. */
export const NoItems = ({
  children
}: Readonly<{
  children: React.ReactNode
}>): React.ReactElement => (
  <Typography sx={{ padding: '16px 0' }}>{children}</Typography>
)

const sort = (field = 'name'): SortPayload => ({ field, order: 'ASC' })

const omitColumns: Array<keyof RichItem> = [
  'id',
  'createdAt',
  'createdBy',
  'remarks',
  'startDate',
  'endDate',
  'vaultLocation',
  'musterRemarks',
  'loanedTo',
  'batch',
  'protectionString',
  'destruction',
  'dispatchJob',
  'legacyMediaType',
  'department',
  'vault'
]

const getFilters = (
  resource?: string,
  projectLabel?: string
): React.ReactElement[] => {
  const filters = [
    // <SourceInput
    //   source='platform'
    //   key='platform'
    //   reference={constants.R_PLATFORMS}
    // />,
    // <SourceInput
    //   source='project'
    //   key='project'
    //   reference={constants.R_PROJECTS}
    // />,
    <SearchInput source='q' key='q' alwaysOn placeholder='Search' />,
    <CreatedByMeFilter
      key='createdByMe'
      source='createdBy_eq'
      label='Created By Me'
    />,
    <SourceInput
      key='createdBy'
      source='createdBy'
      reference={constants.R_USERS}
    />,
    <SourceInput
      key='loanedTo'
      source='loanedTo'
      reference={constants.R_USERS}
    />,
    <TextInput
      source={process.env.MOCK ? 'itemNumber_q' : 'itemNumber__contains'}
      key='itemNumber'
      label='Reference'
    />,
    <SourceInput
      key='mediaType'
      source='mediaType'
      reference={constants.R_MEDIA_TYPE}
    />,
    <SourceInput
      key='legacyMediaType'
      source='legacyMediaType'
      reference={constants.R_MEDIA_TYPE}
      label='Legacy Media Type'
    />,
    <DateRangePicker
      startSource='endDate_gte'
      endSource='startDate_lte'
      startLabel='Start'
      endLabel='End'
      source='date_range'
      key='date_range'
      label='Date Range'
    />,
    <SourceInput
      source='vaultLocation'
      key='vaultLocation'
      sort={sort()}
      reference={constants.R_VAULT_LOCATION}
    />,
    <SourceInput
      source='protectiveMarking'
      key='protectiveMarking'
      sort={sort()}
      reference={constants.R_PROTECTIVE_MARKING}
    />,
    <SourceInput
      source='batch'
      key='batch'
      sort={sort('batchNumber')}
      reference={constants.R_BATCHES}
      inputProps={{ optionText: batchReference }}
    />,
    <SourceInput
      reference={constants.R_DEPARTMENT}
      key='department'
      sort={sort()}
      source='department'
    />,
    <TextInput
      source={process.env.MOCK ? 'remarks_q' : 'remarks__contains'}
      key='remarks'
      label='Remarks'
    />,
    <DateFilter
      source='createdAt'
      label='Created At'
      key='createdAt'
      format='iso'
    />,
    <NullUndefinedFilter
      source={process.env.MOCK ? 'loanedTo_neq' : 'loanedTo__notnull'}
      label='On loan'
      key='loaned'
    />,
    <SourceInput
      source='project'
      key='project'
      label={projectLabel}
      inputProps={{ label: projectLabel }}
      sort={sort('id')}
      reference={constants.R_PROJECTS}
      optionField='name'
    />,
    <SourceInput
      source='platform'
      key='platform'
      sort={sort('id')}
      reference={constants.R_PLATFORMS}
      optionField='name'
    />
  ]
  if (resource === constants.R_ALL_ITEMS) {
    filters.push(
      <NullUndefinedFilter
        source={
          process.env.MOCK ? 'destructionDate_neq' : 'destructionDate__notnull'
        }
        label='Destroyed'
        key='Destruction'
      />,
      <NullUndefinedFilter
        source={
          process.env.MOCK ? 'dispatchedDate_neq' : 'dispatchedDate__notnull'
        }
        label='Dispatched'
        key='Dispatch'
      />
    )
  }
  return filters
}

interface ItemActionsProps {
  preferenceKey: string
  filter?: FilterPayload
}

const ItemActions = (props: Readonly<ItemActionsProps>): React.ReactElement => {
  const { filter, preferenceKey } = props
  return (
    <StyledTopToolbar>
      <ItemAssetReport
        storeKey='items-asset-report'
        filterDefaultValues={filter}
      />
      <FilterButton />
      <SelectColumnsButton preferenceKey={preferenceKey} />
    </StyledTopToolbar>
  )
}

type ModalOpenType =
  | 'destroy'
  | 'location'
  | ''
  | 'loan'
  | 'destroyRemove'
  | 'dispatch'
  | 'dispatchRemove'

type BulkAction = ModalOpenType | 'loanReturn' | 'itemReturn'

type PartialRecord<K extends keyof any, T> = Partial<Record<K, T>>

interface BulkActionsProps {
  // false leaves out a button that could never be used on the page
  buttons?: PartialRecord<BulkAction, boolean>
  preferenceKey?: string
}

export const BulkActions = (
  props: Readonly<BulkActionsProps>
): React.ReactElement => {
  const { buttons } = props

  const {
    location = true,
    loan = true,
    destroyRemove = false,
    dispatchRemove = false,
    destroy = true,
    dispatch = true,
    loanReturn = true,
    itemReturn = true
  } = buttons ?? {}

  const { selectedIds } = useListContext<RichItem>()
  const { data } = useGetMany<Item>(constants.R_ITEMS, {
    ids: selectedIds
  })
  const [open, setOpen] = useState<ModalOpenType>('')
  const refresh = useRefresh()

  const audit = useAudit()
  const dataProvider = useDataProvider()
  const notify = useNotify()

  const { hasAccess } = useCanAccess()
  const canWrite = hasAccess(constants.R_ITEMS, { write: true })
  const oneAtATime = useOneAtATime()

  const why = (action: ItemAction): string | undefined =>
    whyBlocked(action, selectedIds.length, data, canWrite)

  const handleClose = (): void => {
    setOpen('')
  }

  const handleOpen = (type: ModalOpenType): (() => void) => {
    return () => {
      setOpen(type)
    }
  }

  const handleSuccess = (): void => {
    handleClose()
    refresh()
  }

  const getSelectedItems = async (): Promise<Item[]> => {
    const { data: items } = await dataProvider.getMany<Item>(
      constants.R_ITEMS,
      { ids: selectedIds }
    )
    return items
  }

  const removeFromDispatch = async (): Promise<void> => {
    const items = (await getSelectedItems()).filter((item) => item.dispatchJob)
    if (items.length === 0) return
    await removeItemsFromDispatch(
      items,
      items.map((item) => item.id),
      dataProvider as DataProvider,
      audit,
      notify as NotifyFunction
    )
    refresh()
  }

  const returnDispatchedItems = async (): Promise<void> => {
    await returnItemsFromDispatch(
      await getSelectedItems(),
      dataProvider as DataProvider,
      audit,
      notify as NotifyFunction
    )
    refresh()
  }

  const bulkActionsStyle = {
    display: 'flex',
    marginLeft: 2
  }

  return (
    <Box sx={[bulkActionsStyle, { width: '100vw' }]}>
      <Box
        sx={{
          display: 'flex',
          gap: 1
        }}>
        {dispatch && (
          <ActionButton
            label='Dispatch'
            why={why('dispatch')}
            onClick={handleOpen('dispatch')}
          />
        )}
        {destroy && (
          <ActionButton
            label='Destroy'
            why={why('destroy')}
            startIcon={<DeleteSweepIcon />}
            onClick={handleOpen('destroy')}
          />
        )}
        {location && (
          <ActionButton
            label='Change Location'
            why={why('location')}
            onClick={handleOpen('location')}
          />
        )}
        <LoanItemsListBulkActionButtons
          buttons={[
            ...(loan ? (['loan'] as const) : []),
            ...(loanReturn ? (['loanReturn'] as const) : [])
          ]}
          why={why}
        />
        {destroyRemove && canWrite && (
          <ActionButton
            label='Remove'
            why={why('remove')}
            startIcon={<RestoreFromTrash />}
            onClick={handleOpen('destroyRemove')}
          />
        )}
        {itemReturn && (
          <ActionButton
            label='Return'
            why={why('itemReturn')}
            onClick={() => {
              void oneAtATime(returnDispatchedItems)
            }}
          />
        )}
        {dispatchRemove && (
          <ActionButton
            label='Remove'
            why={why('remove')}
            onClick={() => {
              void oneAtATime(removeFromDispatch)
            }}
          />
        )}

        <Modal open={Boolean(open)} onClose={handleClose}>
          {/* a DOM element, not a fragment: the modal's focus trap needs
              one (React 19 hands it a fragment instance otherwise) */}
          <div>
            {open === 'location' && (
              <ChangeLocation
                successCallback={handleSuccess}
                onCancel={handleClose}
                ids={selectedIds}
              />
            )}
            {open === 'destroy' && (
              <DestroyItems
                ids={selectedIds}
                data={data ?? []}
                onClose={handleClose}
                successCallback={handleSuccess}
              />
            )}
            {open === 'destroyRemove' && (
              <DestroyRestoreItems
                ids={selectedIds}
                data={data ?? []}
                onClose={handleClose}
                successCallback={handleSuccess}
              />
            )}
            {open === 'dispatch' && (
              <DispatchItems
                ids={selectedIds}
                data={data ?? []}
                onClose={handleClose}
                successCallback={handleSuccess}
              />
            )}
          </div>
        </Modal>
      </Box>
    </Box>
  )
}

interface ItemListType extends Omit<ListProps, 'children'> {
  filter?: FilterPayload
  children?: React.ReactElement
  datagridConfigurableProps?: DatagridConfigurableProps
  filtersShown?: string[]
  bulkActionButtons?: false | React.ReactElement
  // columns that say nothing on this page, hidden until they are chosen
  hiddenColumns?: string[]
}

export default function ItemList(
  props?: Readonly<ItemListType & SelectColumnsButtonProps>
): React.ReactElement {
  const { options } = useResourceDefinition()
  const { resource } = options ?? {}
  const location = useLocation()
  const searchParams = new URLSearchParams(location.search)
  const filterInSearch = searchParams.get('filter')
  const [projectName, setProjectName] = useState<undefined | string>(undefined)
  const [key, setKey] = useState(0)

  const sKey = filterInSearch ? 'filtered-item-list' : 'items-items-list'
  const {
    datagridConfigurableProps,
    children,
    storeKey = sKey,
    filtersShown,
    preferenceKey = `${constants.R_ITEMS}-items-datagrid-columns`,
    bulkActionButtons,
    filter,
    hiddenColumns,
    ...rest
  } = props ?? {}
  const configData = useConfigData()
  // Live Items and All Items. On other pages the list is part of a record's
  const isWholePage = filter === undefined

  const sx = {
    ...(isWholePage && filtersInViewStyles),
    '& .MuiToolbar-root': {
      '& > form': {
        flex: 1
      }
    }
  }
  useEffect(() => {
    localStorage.removeItem('RaStore.items-items-list')
    localStorage.removeItem('RaStore.richItem.selectedIds')
  }, [location.pathname])

  useEffect(() => {
    if (configData?.projectName) {
      setProjectName(configData.projectName)
      setKey((prev) => prev + 1)
    }
  }, [configData?.projectName])

  const list = (
    <List
      key={key}
      {...(filterInSearch
        ? { disableSyncWithLocation: false }
        : { disableSyncWithLocation: true })}
      sx={sx}
      actions={
        <ItemActions
          preferenceKey={preferenceKey}
          filter={filter ?? options?.filter}
        />
      }
      resource={constants.R_RICH_ITEMS}
      filter={props?.filter ?? options?.filter}
      sort={options?.sort}
      perPage={100}
      pagination={<Pagination rowsPerPageOptions={[10, 25, 50, 100]} />}
      filters={
        !filtersShown
          ? getFilters(resource, configData?.projectName)
          : getFilters(resource, configData?.projectName).filter((f) =>
              filtersShown.includes(f.key as string)
            )
      }
      storeKey={storeKey ?? `${options.resource}-store-key`}
      {...rest}>
      <ItemListData
        bulkActionButtons={bulkActionButtons}
        preferenceKey={preferenceKey}
        resource={resource}
        storeKey={storeKey}
        heading={filter === undefined ? options?.label : undefined}
        projectName={projectName}
        hiddenColumns={hiddenColumns}
        filtersInView={isWholePage}
      />
    </List>
  )
  return isWholePage ? <BelowAppBar>{list}</BelowAppBar> : list
}

interface Props {
  preferenceKey: string
  bulkActionButtons: false | React.ReactElement | undefined
  resource: string
  storeKey: string | false
  // for the lists in the menu; other pages have their own
  heading?: string
  projectName?: string
  hiddenColumns?: string[]
  filtersInView: boolean
}

const ItemListData = ({
  preferenceKey,
  bulkActionButtons,
  resource,
  storeKey,
  heading,
  projectName,
  hiddenColumns = [],
  filtersInView
}: Readonly<Props>): React.ReactElement => {
  const { onUnselectItems } = useListContext<RichItem>()

  // react-admin keeps ticked rows per storeKey. Lists start and end with none,
  // so a bulk action never includes rows ticked on an earlier visit
  useEffect(() => {
    onUnselectItems()
    return () => {
      onUnselectItems()
    }
  }, [])

  const { users, vaultLocations } = useItemList()
  const CommonEndFields = [
    <TextField<Item> source='remarks' key={'remarks'} />,
    <TextField<Item> source='musterRemarks' key={'musterRemarks'} />,
    <TextField<Item>
      source='protectionString'
      label='Protection'
      key={'protectionString'}
    />
  ]
  return (
    <>
      {heading !== undefined && <PageHeading title={heading} />}
      <ResetDateFilter source='createdAt' />
      <ResetDateRangeFilter
        source='date_range'
        startSource='endDate_gte'
        endSource='startDate_lte'
      />
      {filtersInView && <FiltersInView />}
      <DatagridConfigurableWithShow
        resource={constants.R_RICH_ITEMS}
        storeKey={storeKey}
        bulkActionButtons={
          bulkActionButtons ?? <BulkActions preferenceKey={preferenceKey} />
        }
        preferenceKey={preferenceKey}
        omit={[...omitColumns, ...hiddenColumns]}>
        <FunctionField<RichItem>
          label='Reference'
          source='itemNumber'
          render={itemReference}
        />
        <TextField<RichItem> source='id' />
        <DateField<RichItem> showTime source='createdAt' label='Created At' />
        <SourceField<RichItem>
          source='createdBy'
          sortBy='createdByName'
          reference={constants.R_USERS}
        />
        <FunctionField<RichItem>
          label='Location'
          // a name for hiding it; it is made of several fields
          source='location'
          sortable={false}
          render={(record) => {
            if (record.loanedTo) {
              return users?.[record.loanedTo]?.name
            } else if (record.destructionDate !== null) {
              return 'DESTROYED'
            } else if (record.destruction !== null) {
              return 'DEST (PENDING)'
            } else if (record.dispatchedDate !== null) {
              return 'SENT'
            } else if (record.dispatchJob !== null) {
              return 'SENT (PENDING)'
            } else
              return (
                record.vaultLocation &&
                vaultLocations?.[record.vaultLocation]?.name
              )
          }}
        />
        <SourceField<RichItem>
          link={false}
          source='mediaType'
          sortBy='mediaTypeName'
          reference={constants.R_MEDIA_TYPE}
          label='Media type'
        />
        <SourceField<Item>
          link={false}
          source='legacyMediaType'
          sortBy='legacyMediaTypeName'
          reference={constants.R_MEDIA_TYPE}
          label='Legacy Media type'
        />
        <SourceField<RichItem>
          link='show'
          source='loanedTo'
          sortBy='loanedToName'
          reference={constants.R_USERS}
          label='Loaned to'
        />
        <DateField<RichItem> showTime source='startDate' />
        <DateField<RichItem> showTime source='endDate' />
        <SourceField<RichItem>
          link={false}
          source='vaultLocation'
          sortBy='vaultLocationName'
          reference={constants.R_VAULT_LOCATION}
        />
        <SourceField<RichItem>
          source='protectiveMarking'
          sortBy='protectiveMarkingName'
          reference={constants.R_PROTECTIVE_MARKING}
        />
        <ReferenceField<RichItem>
          link={false}
          reference={constants.R_BATCHES}
          source='batch'
          sortBy='batchNumber'>
          <FunctionField<Batch> render={batchReference} />
        </ReferenceField>
        <SourceField<RichItem>
          link='show'
          source='platform'
          sortBy='platformName'
          reference={constants.R_PLATFORMS}
        />
        <SourceField<RichItem>
          source='department'
          sortBy='departmentName'
          label='Department'
          reference={constants.R_DEPARTMENT}
        />
        <SourceField<RichItem>
          source='vault'
          sortBy='vaultName'
          label='Vault'
          reference={constants.R_VAULT}
        />
        {projectName && (
          <SourceField<RichItem>
            link={false}
            source='project'
            sortBy='projectName'
            label={projectName}
            reference={constants.R_PROJECTS}
          />
        )}

        {resource !== constants.R_RICH_ITEMS
          ? [
              <SourceField<RichItem>
                link={false}
                source='destruction'
                sortBy='destructionName'
                reference={constants.R_DESTRUCTION}
                sourceField='name'
                key={'destruction'}
              />,
              <DateField<RichItem>
                source='destructionDate'
                key={'destructionDate'}
              />,
              <SourceField<RichItem>
                link={false}
                source='dispatchJob'
                sortBy='dispatchJobName'
                reference={constants.R_DISPATCH}
                sourceField='name'
                label='Dispatch'
                key={'dispatchJob'}
              />,
              <DateField<RichItem>
                source='dispatchedDate'
                key={'dispatchJob'}
              />,
              ...CommonEndFields
            ]
          : CommonEndFields}
        {/* <SourceField source='project' reference={constants.R_PROJECTS} /> */}
        {/* <SourceField source='platform' reference={constants.R_PLATFORMS} /> */}
      </DatagridConfigurableWithShow>
    </>
  )
}

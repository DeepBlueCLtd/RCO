import { Card, CardContent } from '@mui/material'
import {
  Box,
  Button,
  type Theme,
  Typography,
  type SxProps
} from '@mui/material'
import React, { useState } from 'react'
import {
  Datagrid,
  type FilterPayload,
  List,
  ResourceContext,
  TextField,
  type DatagridProps,
  type SortPayload,
  useListContext
} from 'react-admin'
import { type CSSObject, styled } from '@mui/material/styles'
import { Link } from 'react-router-dom'
import { ICON_BATCH, R_BATCHES } from '../constants'
import FlexBox from './FlexBox'
import SourceField from './SourceField'

const labelStyle = ({ theme }: { theme: Theme }): CSSObject => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  fontWeight: 'bold',
  color: theme.palette.common.black
})
const LabelLink = styled(Link)(labelStyle)
const Label = styled('div')(labelStyle)

const cardContentSx: SxProps<Theme> = {
  padding: '10px 0 0',
  minHeight: '260px',
  '&:last-child': {
    paddingBottom: 0
  }
}

const containerSx: SxProps<Theme> = {
  mt: 2,
  overflowX: 'auto',
  '& .MuiPaper-root': {
    boxShadow: 'unset !important'
  },
  // three panels share the welcome page, so keep the tables compact
  '& tr th, & tr td': {
    paddingLeft: '8px',
    paddingRight: '8px'
  },
  '& tr th, & tr th span': {
    fontSize: '0.875rem'
  },
  '& tr td': {
    whiteSpace: 'nowrap'
  },
  '& tr:last-child td': {
    borderBottom: 0
  }
}

interface Field<T> {
  source: keyof T
  reference?: string
  component?: React.FC<any>
  label?: string
  sortable?: boolean
}

interface Props<T> extends DatagridProps {
  resource: string
  itemsCount?: number
  label?: string
  fields: Array<Field<T>>
  filter?: FilterPayload
  search?: string
  rowSx?: (data: T) => SxProps
  isTitleClickable?: boolean
  sort?: SortPayload
  /** Say when there are more rows than shown, with a button to show them */
  expandable?: boolean
}

/** The most rows an expanded list shows */
const EXPANDED_COUNT = 1000

const ShowAll = ({
  onClick
}: Readonly<{ onClick: () => void }>): React.ReactNode => {
  const { data = [], total = 0 } = useListContext()
  if (total <= data.length) return null
  return (
    <FlexBox sx={{ justifyContent: 'center', padding: '5px' }}>
      <Typography variant='body2'>
        Showing {data.length} of {total}
      </Typography>
      <Button size='small' onClick={onClick}>
        Show all
      </Button>
    </FlexBox>
  )
}

function Column<T extends Batch | Dispatch | LoanUser>(
  props: Readonly<Field<T>>
): React.ReactElement {
  const { source, reference, component, label = '', sortable } = props
  if (typeof component !== 'undefined') {
    return React.createElement(component, { source })
  }
  if (typeof reference !== 'undefined') {
    return (
      <SourceField<T>
        link={false}
        source={source}
        reference={reference}
        label={label}
        textProps={{ sortable }}
      />
    )
  }
  return <TextField source={source as string} sortable={sortable} />
}

interface RecentCardProps extends DatagridProps {
  children: React.ReactElement
  label?: string
  resource?: string
  search?: string
  isTitleClickable?: boolean
}

export function RecentCard(
  props: Readonly<RecentCardProps>
): React.ReactElement {
  const { label, resource = '', children, search, isTitleClickable } = props
  return (
    <Box sx={{ minWidth: 0 }}>
      <Card variant='outlined'>
        <CardContent sx={cardContentSx}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '15px',
              justifyContent: 'center'
            }}>
            {resource === R_BATCHES ? <ICON_BATCH /> : ''}
            <Typography variant='h6'>
              {typeof label !== 'undefined' &&
                (isTitleClickable !== false ? (
                  <LabelLink
                    to={{
                      pathname: resource,
                      ...(search !== undefined ? { search } : null)
                    }}>
                    {label}
                  </LabelLink>
                ) : (
                  <Label>{label}</Label>
                ))}
            </Typography>
          </div>
          <Box sx={containerSx}>{children}</Box>
        </CardContent>
      </Card>
    </Box>
  )
}
export default function Recent<T extends Batch | Dispatch | LoanUser>(
  props: Readonly<Props<T>>
): React.ReactElement {
  const {
    resource,
    itemsCount = 10,
    label,
    fields = [],
    filter,
    search,
    rowSx,
    rowClick,
    isTitleClickable,
    sort = { field: 'id', order: 'DESC' },
    expandable = false
  } = props
  const [expanded, setExpanded] = useState(false)

  return (
    <RecentCard
      label={label}
      resource={resource}
      search={search}
      isTitleClickable={isTitleClickable}>
      <ResourceContext.Provider value={resource}>
        <List
          filter={filter}
          storeKey={`recent-${resource}`}
          actions={false}
          perPage={expanded ? EXPANDED_COUNT : itemsCount}
          pagination={false}
          sort={sort}
          empty={<></>}>
          <Datagrid
            rowSx={rowSx}
            /* include headers header={() => null} */
            bulkActionButtons={false}
            rowClick={rowClick ?? 'show'}>
            {fields.map((column, index) => (
              <Column<T> key={index} {...column} sortable={false} />
            ))}
          </Datagrid>
          {expandable && !expanded ? (
            <ShowAll
              onClick={() => {
                setExpanded(true)
              }}
            />
          ) : null}
        </List>
      </ResourceContext.Provider>
    </RecentCard>
  )
}

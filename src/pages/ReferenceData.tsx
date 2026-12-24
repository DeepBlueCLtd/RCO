import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  type SxProps,
  type Theme,
  Typography
} from '@mui/material'
import type React from 'react'
import { type CreatePathParams, useCreatePath, useRedirect } from 'react-admin'
import PageHeading from '../components/PageHeading'
import { useConfigData } from '../utils/useConfigData'

interface CardWithNavigationProps {
  title: string
  path: string
  type?: CreatePathParams['type']
  isRarelyUsed?: boolean
}

// rarely used cards are short; the rest are 150px squares
const cardContentSx = (rarelyUsed: boolean): SxProps<Theme> => ({
  height: rarelyUsed ? '50px' : '150px',
  width: rarelyUsed ? 'auto' : '150px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center'
})

const CardWithNavigation = (
  props: Readonly<CardWithNavigationProps>
): React.ReactElement => {
  const { path, title, type = 'list' } = props
  const createPath = useCreatePath()
  const redirect = useRedirect()
  const pathStr: string = path
  const to = createPath({ resource: pathStr, type })
  return (
    <Card
      onClick={() => {
        redirect(to)
      }}>
      <CardActionArea>
        <CardContent sx={cardContentSx(props.isRarelyUsed === true)}>
          <Typography>{title}</Typography>
        </CardContent>
      </CardActionArea>
    </Card>
  )
}

export default function ReferenceData(): React.ReactElement {
  const configData = useConfigData()

  const mainReferenceRoutes = [
    { path: '/platform', title: 'Platforms' },
    { path: '/audit', title: 'Audit Log' },
    { path: '/address', title: 'Addresses' }
  ]

  const rarelyUsedRoutes = [
    { path: '/organisation', title: 'Organisation' },
    { path: '/protectiveMarking', title: 'Protective Marking' },
    { path: '/mediaType', title: 'Media Type' },
    { path: '/vault', title: 'Vault' }
  ]

  const rarelyThirdRowUsedRoutes = [
    { path: '/catCode', title: configData?.catCode ?? 'Cat Code' },
    { path: '/catHandle', title: configData?.catHandle ?? 'Cat Handle' },
    { path: '/catCave', title: configData?.catCave ?? 'Cat Cave' },
    { path: '/department', title: 'Department' }
  ]
  return (
    <div>
      <PageHeading title='Reference Data' />
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '20px',
          padding: '20px'
        }}>
        {mainReferenceRoutes.map((route) => (
          <CardWithNavigation key={route.title} {...route} />
        ))}
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '20px',
          padding: '20px'
        }}>
        {rarelyUsedRoutes.map((route) => (
          <CardWithNavigation isRarelyUsed key={route.title} {...route} />
        ))}
      </Box>

      <Typography
        sx={{
          padding: '20px',
          fontWeight: '600',
          fontSize: '18px'
        }}>
        Maintainers Only
      </Typography>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '20px',
          padding: '20px'
        }}>
        {rarelyThirdRowUsedRoutes.map((route) => (
          <CardWithNavigation isRarelyUsed key={route.title} {...route} />
        ))}
      </Box>
    </div>
  )
}

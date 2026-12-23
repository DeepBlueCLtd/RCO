import type React from 'react'
import { useMemo } from 'react'
import type { SxProps, Theme } from '@mui/material'
import { Menu, MenuItemLink } from 'react-admin'
import { LibraryBooks, Home, MenuBook } from '@mui/icons-material'
import * as constants from '../../constants'
import useCanAccess from '../../hooks/useCanAccess'
import { GUIDE_PATH } from '../../userGuide/guide'

const menuSx: SxProps<Theme> = (theme) => ({
  // the doubled class outranks react-admin's own active colour
  '& .RaMenuItemLink-active.RaMenuItemLink-active': {
    background: theme.palette.primary.light,
    color: theme.palette.common.white,
    '& svg': {
      fill: theme.palette.common.white
    }
  }
})

export const SideMenus = (): React.ReactElement => {
  const { hasAccess, loading } = useCanAccess()

  const accessStates = useMemo(() => {
    return {
      batchHasAccess: hasAccess(constants.R_BATCHES, { read: true }),
      itemsHasAccess: hasAccess(constants.R_ITEMS, { read: true }),
      vaultLocationHasAccess: hasAccess(constants.R_VAULT_LOCATION, {
        read: true
      }),
      projectsHasAccess: hasAccess(constants.R_PROJECTS, { read: true }),
      platformsHasAccess: hasAccess(constants.R_PLATFORMS, { read: true }),
      usersHasAccess: hasAccess(constants.R_USERS, { read: true }),
      referenceDataHasAccess: hasAccess('reference-data', { read: true }),
      destructionHasAccess: hasAccess(constants.R_DESTRUCTION, { read: true }),
      dispatchHasAccess: hasAccess(constants.R_DISPATCH, { read: true }),
      welcomeHasAccess: hasAccess('welcome-page', { read: true })
    }
  }, [loading])

  if (loading) return <></>

  return (
    <Menu sx={menuSx}>
      {accessStates.welcomeHasAccess && (
        <MenuItemLink to={'/'} primaryText='Welcome' leftIcon={<Home />} />
      )}
      {accessStates.platformsHasAccess && (
        <Menu.ResourceItem name={constants.R_PLATFORMS} />
      )}
      {accessStates.projectsHasAccess && (
        <Menu.ResourceItem name={constants.R_PROJECTS} />
      )}
      {accessStates.batchHasAccess && (
        <Menu.ResourceItem name={constants.R_BATCHES} />
      )}
      {accessStates.itemsHasAccess && (
        <Menu.ResourceItem name={constants.R_RICH_ITEMS} />
      )}
      {accessStates.vaultLocationHasAccess && (
        <Menu.ResourceItem name={constants.R_VAULT_LOCATION} />
      )}
      {accessStates.platformsHasAccess && (
        <Menu.ResourceItem name={constants.R_PLATFORMS} />
      )}
      {accessStates.usersHasAccess && (
        <Menu.ResourceItem name={constants.R_USERS} />
      )}
      {accessStates.dispatchHasAccess && (
        <Menu.ResourceItem name={constants.R_DISPATCH} />
      )}
      {accessStates.destructionHasAccess && (
        <Menu.ResourceItem name={constants.R_DESTRUCTION} />
      )}
      {accessStates.itemsHasAccess && (
        <Menu.ResourceItem name={constants.R_ALL_ITEMS} />
      )}
      {accessStates.referenceDataHasAccess && (
        <Menu.Item
          to='/reference-data'
          primaryText='Reference Data'
          leftIcon={<LibraryBooks />}
        />
      )}
      <Menu.Item
        to={GUIDE_PATH}
        primaryText='User guide'
        leftIcon={<MenuBook />}
      />
    </Menu>
  )
}

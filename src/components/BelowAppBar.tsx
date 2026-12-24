import type { ReactElement, ReactNode } from 'react'
import { Box, useScrollTrigger } from '@mui/material'

/**
 * Sets `--app-bar-height` to the space the app bar takes at the top of the
 * window: it slides away when the page scrolls down and returns when it scrolls
 * up. This is the same trigger as react-admin's HideOnScroll. A CSS variable
 * moves sticky elements without rendering a long table again.
 */
const BelowAppBar = ({
  children
}: Readonly<{ children: ReactNode }>): ReactElement => {
  const appBarHidden = useScrollTrigger()
  return (
    <Box
      sx={(theme) => ({
        '--app-bar-height': appBarHidden ? '0px' : theme.spacing(6)
      })}>
      {children}
    </Box>
  )
}

export default BelowAppBar

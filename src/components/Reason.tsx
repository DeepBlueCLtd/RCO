import type { ReactElement } from 'react'
import { Tooltip } from '@mui/material'

/** Says why the button in it is grey, when the mouse is over it. */
export default function Reason({
  why,
  children
}: Readonly<{
  why: string | undefined
  children: ReactElement
}>): ReactElement {
  return (
    <Tooltip title={why ?? ''}>
      {/* a disabled button has no mouse events of its own */}
      <span>{children}</span>
    </Tooltip>
  )
}

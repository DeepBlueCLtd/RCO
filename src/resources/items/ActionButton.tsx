import type { ReactElement, ReactNode } from 'react'
import { Button } from '@mui/material'
import Reason from '../../components/Reason'

interface Props {
  label: string
  // why it can't be used, if it can't: the button is grey, and says so
  why: string | undefined
  startIcon?: ReactNode
  onClick: () => void
}

/** A button for the ticked items of a list. */
export default function ActionButton({
  label,
  why,
  startIcon,
  onClick
}: Readonly<Props>): ReactElement {
  return (
    <Reason why={why}>
      <Button
        disabled={why !== undefined}
        startIcon={startIcon}
        onClick={onClick}
        size='small'
        variant='outlined'>
        {label}
      </Button>
    </Reason>
  )
}

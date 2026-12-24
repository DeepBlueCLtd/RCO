import { Box } from '@mui/system'
import type React from 'react'
import { SaveButton, type SaveButtonProps, Toolbar } from 'react-admin'

const EditToolBar = (
  props: Readonly<SaveButtonProps & { isValid?: boolean }>
): React.ReactElement => {
  const { isValid, ...saveButtonProps } = props

  return (
    <Toolbar>
      <Box
        sx={{
          display: 'flex',
          width: '100%',
          justifyContent: 'space-between'
        }}>
        <SaveButton
          {...saveButtonProps}
          disabled={saveButtonProps.onClick !== undefined && !isValid}
        />
      </Box>
    </Toolbar>
  )
}

export default EditToolBar

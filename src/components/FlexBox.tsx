import { Box, type BoxProps } from '@mui/material'

const FlexBox = (props: Readonly<BoxProps>): React.ReactElement => {
  const { children, ...rest } = props
  return (
    <Box
      {...rest}
      sx={[
        {
          display: 'flex',
          width: '100%',
          alignItems: 'center',
          columnGap: '20px'
        },
        ...(Array.isArray(rest.sx) ? rest.sx : [rest.sx])
      ]}>
      {children}
    </Box>
  )
}

export default FlexBox

import { defaultTheme } from 'react-admin'
import { usesTestTheme } from '../utils/runtime-config'

// Built on first use, after the runtime settings are loaded (src/main.tsx)
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const buildRcoTheme = (isDevelopment: boolean) => ({
  ...defaultTheme,
  palette: {
    primary: {
      main: isDevelopment ? '#940202' : '#1F3860'
    },
    secondary: {
      main: isDevelopment ? '#940202' : '#1F3860'
    }
  },
  components: {
    ...defaultTheme.components,
    RaShow: {
      styleOverrides: {
        root: {
          '& .Mui-disabled': {
            background: '#fff !important',
            color: 'rgba(0, 0, 0, 0.6) !important'
          },
          '& .MuiInputBase-input': {
            WebkitTextFillColor: 'rgba(0, 0, 0) !important'
          }
        }
      }
    },
    RaDatagrid: {
      styleOverrides: {
        root: {
          '& .RaDatagrid-headerCell': {
            fontWeight: 'bold',
            fontSize: '16px'
          }
        }
      }
    }
  }
})

let theme: ReturnType<typeof buildRcoTheme> | undefined

export const getRcoTheme = (): ReturnType<typeof buildRcoTheme> => {
  theme = theme ?? buildRcoTheme(usesTestTheme())
  return theme
}

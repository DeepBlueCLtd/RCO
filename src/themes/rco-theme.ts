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
    // react-admin 5 makes inputs full width; keep RCO's layouts as they were
    MuiAutocomplete: {
      ...defaultTheme.components?.MuiAutocomplete,
      defaultProps: {
        ...defaultTheme.components?.MuiAutocomplete?.defaultProps,
        fullWidth: false
      },
      // MUI 5 made the text field fill the autocomplete; MUI 9 doesn't
      styleOverrides: {
        ...defaultTheme.components?.MuiAutocomplete?.styleOverrides,
        root: { '& .MuiFormControl-root': { width: '100%' } }
      }
    },
    MuiTextField: {
      ...defaultTheme.components?.MuiTextField,
      defaultProps: {
        ...defaultTheme.components?.MuiTextField?.defaultProps,
        fullWidth: false
      }
    },
    MuiFormControl: {
      ...defaultTheme.components?.MuiFormControl,
      defaultProps: {
        ...defaultTheme.components?.MuiFormControl?.defaultProps,
        fullWidth: false
      }
    },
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
    // react-admin 4's links weren't underlined (react-admin 5 uses MUI's default)
    RaLink: {
      defaultProps: { underline: 'none' }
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

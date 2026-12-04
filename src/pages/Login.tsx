import * as React from 'react'
import Button from '@mui/material/Button'
import CssBaseline from '@mui/material/CssBaseline'
import TextField from '@mui/material/TextField'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Container from '@mui/material/Container'
import Alert from '@mui/material/Alert'
import Link from '@mui/material/Link'
import { useLogin, useNotify } from 'react-admin'
import AppIcon from '../assets/rco_transparent.png'
import * as constants from '../constants'
import {
  getDemoLogins,
  usesTestTheme,
  type DemoLogins
} from '../utils/runtime-config'

interface DemoLoginsBoxProps {
  logins: DemoLogins
  onPick: (username: string) => void
}

/** Demo only: the sample logins, so nobody has to look in the server log. */
const DemoLoginsBox = ({
  logins,
  onPick
}: DemoLoginsBoxProps): React.ReactElement => (
  <Alert
    severity='info'
    sx={{ mt: 2, width: '100%' }}
    data-testid='demo-logins'>
    Demo logins:{' '}
    {logins.usernames.map((username, index) => (
      <React.Fragment key={username}>
        {index > 0 && ' / '}
        <Link
          component='button'
          type='button'
          onClick={() => {
            onPick(username)
          }}
          title={`Fill in ${username}`}>
          {username}
        </Link>
      </React.Fragment>
    ))}
    , password: <code>{logins.password}</code>
  </Alert>
)

export default function Login(): React.ReactElement {
  const login = useLogin()
  const notify = useNotify()
  const isDevelopment = usesTestTheme()
  const demoLogins = getDemoLogins()
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('')
  const pickDemoLogin = (name: string): void => {
    setUsername(name)
    setPassword(demoLogins?.password ?? '')
  }
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const username = formData.get('username') as string
    const password = formData.get('password') as string
    login({ username, password })
      .catch((err) => {
        notify(err.message ?? 'Invalid staff-ID or password', { type: 'error' })
      })
      .then(() => {
        const storageEvent = new StorageEvent('storage', {
          key: constants.AUTH_STATE_CHANGED
        })
        window.dispatchEvent(storageEvent)
      })
      .catch(console.error)
  }

  return (
    <>
      <Container
        sx={{
          backgroundImage: isDevelopment
            ? 'radial-gradient(circle at 50% 14em, #6e3737 0%, #940202 60%, #940202 100%)'
            : 'radial-gradient(circle at 50% 14em, #313264 0%, #00023b 60%, #00023b 100%)',

          minHeight: '100vh',
          minWidth: '100vw',
          paddingTop: '10%'
        }}>
        <CssBaseline />
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            background: 'white',
            maxWidth: '500px',
            margin: 'auto'
          }}>
          <div style={{ paddingTop: '7%', textAlign: 'center' }}>
            <img
              src={AppIcon}
              style={{
                width: '52px',
                height: '52px',
                padding: '3px',
                marginTop: '5px'
              }}
            />
            <Typography component='h1' variant='h5'>
              Welcome to {isDevelopment ? 'VAL_DEV' : 'VAL'}
            </Typography>
          </div>
          {demoLogins !== undefined && (
            <Box sx={{ px: '5%', width: '100%' }}>
              <DemoLoginsBox logins={demoLogins} onPick={pickDemoLogin} />
            </Box>
          )}
          <Box
            component='form'
            onSubmit={handleSubmit}
            sx={{ mt: 1, padding: '5%' }}>
            <TextField
              margin='normal'
              required
              fullWidth
              id='username'
              label='Username'
              name='username'
              autoComplete='username'
              autoFocus
              value={username}
              onChange={(event) => {
                setUsername(event.target.value)
              }}
            />
            <TextField
              margin='normal'
              fullWidth
              required
              name='password'
              label='Password'
              id='password'
              autoComplete='current-password'
              type='password'
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
              }}
            />

            <Button
              type='submit'
              fullWidth
              variant='contained'
              sx={{ mt: 3, mb: 2 }}>
              Login
            </Button>
          </Box>
        </Box>
      </Container>
    </>
  )
}

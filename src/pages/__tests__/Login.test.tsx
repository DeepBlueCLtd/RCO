import { fireEvent, render, screen } from '@testing-library/react'
import Login from '../Login'
import { applyRuntimeConfig } from '../../utils/runtime-config'

const mockLogin = jest.fn().mockResolvedValue(undefined)
jest.mock('react-admin', () => ({
  useLogin: () => mockLogin,
  useNotify: () => jest.fn()
}))

const demoLogins = {
  usernames: ['demo', 'demo-user', 'demo-viewer'],
  password: 'demo'
}

describe('Login page', () => {
  afterEach(() => {
    applyRuntimeConfig({})
    mockLogin.mockClear()
  })

  it('shows no demo logins on a real instance', () => {
    applyRuntimeConfig({ instance: 'production', demoLogins })
    render(<Login />)
    expect(screen.queryByTestId('demo-logins')).not.toBeInTheDocument()
  })

  it('shows the demo logins in demo mode', () => {
    applyRuntimeConfig({ instance: 'demo', demoLogins })
    render(<Login />)
    const box = screen.getByTestId('demo-logins')
    expect(box).toHaveTextContent(
      'Demo logins: demo / demo-user / demo-viewer, password: demo'
    )
  })

  it('fills in the form from a demo username, ready to log in', () => {
    applyRuntimeConfig({ instance: 'demo', demoLogins })
    render(<Login />)
    fireEvent.click(screen.getByRole('button', { name: 'demo-user' }))
    expect(screen.getByLabelText(/Username/)).toHaveValue('demo-user')
    expect(screen.getByLabelText(/Password/)).toHaveValue('demo')
    fireEvent.click(screen.getByRole('button', { name: 'Login' }))
    expect(mockLogin).toHaveBeenCalledWith({
      username: 'demo-user',
      password: 'demo'
    })
  })
})

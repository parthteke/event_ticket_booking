import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './authContext'

function AuthenticationHarness() {
  const { user, token, setAuthentication, clearAuthentication } = useAuth()

  return (
    <div>
      <p>{user ? user.role ?? 'role unavailable' : 'anonymous'}</p>
      <p>{token ?? 'no token'}</p>
      <button
        onClick={() =>
          setAuthentication({
            user: { id: 12, role: 'user' },
            token: 'backend-token',
          })
        }
        type="button"
      >
        Accept backend authentication
      </button>
      <button onClick={clearAuthentication} type="button">
        Clear authentication
      </button>
    </div>
  )
}

describe('AuthProvider', () => {
  it('starts without an authenticated user or token', () => {
    render(
      <AuthProvider>
        <AuthenticationHarness />
      </AuthProvider>,
    )

    expect(screen.getByText('anonymous')).toBeInTheDocument()
    expect(screen.getByText('no token')).toBeInTheDocument()
  })

  it('stores and clears backend-provided authentication data', async () => {
    const user = userEvent.setup()
    render(
      <AuthProvider>
        <AuthenticationHarness />
      </AuthProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Accept backend authentication' }))
    expect(screen.getByText('user')).toBeInTheDocument()
    expect(screen.getByText('backend-token')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear authentication' }))
    expect(screen.getByText('anonymous')).toBeInTheDocument()
    expect(screen.getByText('no token')).toBeInTheDocument()
  })
})

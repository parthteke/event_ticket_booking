import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import apiClient from '../api/apiClient'
import { AdminRoute, ProtectedRoute } from '../components/RouteGuards'
import { AuthProvider } from '../context/AuthProvider'
import { useAuth } from '../context/authContext'
import LoginPage from './LoginPage'

vi.mock('../api/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

function AuthenticationDestination() {
  const { user, token } = useAuth()
  return <p>Authenticated as {user.role} with token {token}</p>
}

function renderLoginPage() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<LoginPage />} path="/login" />
          <Route element={<ProtectedRoute />}>
            <Route
              element={<AuthenticationDestination />}
              path="/account"
            />
          </Route>
          <Route element={<AdminRoute />}>
            <Route
              element={<AuthenticationDestination />}
              path="/admin"
            />
          </Route>
          <Route element={<p>Access denied</p>} path="/forbidden" />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

async function fillValidLogin(user) {
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
  await user.type(screen.getByLabelText('Password'), 'Password123!')
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses the backend token format, fetches the authenticated user, and updates auth state', async () => {
    const user = userEvent.setup()
    apiClient.post.mockResolvedValue({
      data: { access_token: 'signed-jwt', token_type: 'bearer' },
    })
    apiClient.get.mockResolvedValue({
      data: {
        id: 8,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'user',
      },
    })
    renderLoginPage()

    await fillValidLogin(user)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(apiClient.post).toHaveBeenCalledWith('/api/auth/login', {
      email: 'ada@example.com',
      password: 'Password123!',
    })
    expect(apiClient.get).toHaveBeenCalledWith('/api/auth/me', {
      headers: { Authorization: 'bearer signed-jwt' },
    })
    expect(
      await screen.findByText('Authenticated as user with token signed-jwt'),
    ).toBeInTheDocument()
  })

  it('uses the same login flow and grants the admin destination only for the backend role', async () => {
    const user = userEvent.setup()
    apiClient.post.mockResolvedValue({
      data: { access_token: 'admin-jwt', token_type: 'bearer' },
    })
    apiClient.get.mockResolvedValue({
      data: {
        id: 9,
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
      },
    })
    renderLoginPage()

    await fillValidLogin(user)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(
      await screen.findByText('Authenticated as admin with token admin-jwt'),
    ).toBeInTheDocument()
    expect(apiClient.post).toHaveBeenCalledTimes(1)
  })

  it('requires email and password', async () => {
    const user = userEvent.setup()
    renderLoginPage()

    expect(screen.getByLabelText('Email')).toBeRequired()
    expect(screen.getByLabelText('Password')).toBeRequired()
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('displays the backend invalid-credentials message', async () => {
    const user = userEvent.setup()
    apiClient.post.mockRejectedValue({
      response: {
        status: 401,
        data: { detail: 'Incorrect email or password.' },
      },
    })
    renderLoginPage()

    await fillValidLogin(user)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Incorrect email or password.',
    )
    expect(apiClient.get).not.toHaveBeenCalled()
  })

  it('displays backend errors returned by the login endpoint', async () => {
    const user = userEvent.setup()
    apiClient.post.mockRejectedValue({
      response: {
        status: 500,
        data: { detail: 'Authentication service is unavailable.' },
      },
    })
    renderLoginPage()

    await fillValidLogin(user)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Authentication service is unavailable.',
    )
    expect(apiClient.get).not.toHaveBeenCalled()
  })

  it('keeps the form busy and prevents repeat submissions while loading', async () => {
    const user = userEvent.setup()
    let resolveLogin
    apiClient.get.mockResolvedValue({
      data: {
        id: 8,
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        role: 'user',
      },
    })
    apiClient.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve
        }),
    )
    renderLoginPage()

    await fillValidLogin(user)
    const submitButton = screen.getByRole('button', { name: 'Log in' })
    await user.click(submitButton)

    expect(screen.getByRole('status')).toHaveTextContent('Signing in...')
    expect(submitButton).toBeDisabled()
    await user.click(submitButton)
    expect(apiClient.post).toHaveBeenCalledTimes(1)

    resolveLogin({
      data: { access_token: 'signed-jwt', token_type: 'bearer' },
    })
    await waitFor(() => {
      expect(apiClient.get).toHaveBeenCalled()
    })
  })

  it('displays backend errors when the authenticated-user request fails', async () => {
    const user = userEvent.setup()
    apiClient.post.mockResolvedValue({
      data: { access_token: 'signed-jwt', token_type: 'bearer' },
    })
    apiClient.get.mockRejectedValue({
      response: {
        status: 401,
        data: { detail: 'Could not validate credentials.' },
      },
    })
    renderLoginPage()

    await fillValidLogin(user)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not validate credentials.',
    )
    expect(screen.queryByText(/Authenticated as/)).not.toBeInTheDocument()
  })

  it('does not expose role selection in the login form', () => {
    renderLoginPage()

    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument()
  })
})

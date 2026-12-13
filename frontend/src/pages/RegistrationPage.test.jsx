import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import apiClient from '../api/apiClient'
import RegistrationPage from './RegistrationPage'

vi.mock('../api/apiClient', () => ({
  default: {
    post: vi.fn(),
  },
}))

function renderRegistrationPage() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <Routes>
        <Route element={<RegistrationPage />} path="/register" />
        <Route element={<p>Login destination</p>} path="/login" />
      </Routes>
    </MemoryRouter>,
  )
}

async function fillValidRegistration(user) {
  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
  await user.type(screen.getByLabelText('Password'), 'analytical1')
}

describe('RegistrationPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('submits the backend request shape and navigates to login on success', async () => {
    const user = userEvent.setup()
    apiClient.post.mockResolvedValue({
      status: 201,
      data: { name: 'Ada Lovelace', email: 'ada@example.com' },
    })
    renderRegistrationPage()

    await fillValidRegistration(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(apiClient.post).toHaveBeenCalledWith('/users/register', {
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'analytical1',
    })
    expect(screen.queryByLabelText(/role/i)).not.toBeInTheDocument()
    expect(await screen.findByText('Login destination')).toBeInTheDocument()
  })

  it('requires name, email, and password before submitting', async () => {
    const user = userEvent.setup()
    renderRegistrationPage()

    expect(screen.getByLabelText('Name')).toBeRequired()
    expect(screen.getByLabelText('Email')).toBeRequired()
    expect(screen.getByLabelText('Password')).toBeRequired()
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('rejects invalid email formats before making a request', async () => {
    const user = userEvent.setup()
    renderRegistrationPage()
    await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Password'), 'analytical1')

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByLabelText('Email')).toBeInvalid()
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('validates passwords using the backend minimum length, letter, and number rules', async () => {
    const user = userEvent.setup()
    renderRegistrationPage()
    await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Password'), 'abcdefgh')

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Password must be at least 8 characters and contain letters and numbers.',
    )
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('displays the backend duplicate-account error', async () => {
    const user = userEvent.setup()
    apiClient.post.mockRejectedValue({
      response: {
        status: 400,
        data: { detail: 'An account with this email already exists.' },
      },
    })
    renderRegistrationPage()
    await fillValidRegistration(user)

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists.',
    )
  })

  it('displays FastAPI field validation messages returned by the backend', async () => {
    const user = userEvent.setup()
    apiClient.post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          detail: [
            {
              loc: ['body', 'name'],
              msg: 'Field required',
              type: 'missing',
            },
          ],
        },
      },
    })
    renderRegistrationPage()
    await fillValidRegistration(user)

    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Field required')
  })

  it('prevents a second submission while registration is pending', async () => {
    const user = userEvent.setup()
    let resolveRequest
    apiClient.post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve
        }),
    )
    renderRegistrationPage()
    await fillValidRegistration(user)

    const submitButton = screen.getByRole('button', { name: 'Create account' })
    await user.click(submitButton)
    expect(submitButton).toBeDisabled()
    await user.click(submitButton)

    expect(apiClient.post).toHaveBeenCalledTimes(1)
    resolveRequest({
      status: 201,
      data: { name: 'Ada Lovelace', email: 'ada@example.com' },
    })
    await waitFor(() => {
      expect(screen.getByText('Login destination')).toBeInTheDocument()
    })
  })
})

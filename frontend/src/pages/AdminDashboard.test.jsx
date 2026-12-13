import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import apiClient from '../api/apiClient'
import { AdminRoute } from '../components/RouteGuards'
import { AuthProvider } from '../context/AuthProvider'
import AdminDashboard from './AdminDashboard'

vi.mock('../api/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const event = {
  id: 12,
  event_code: 'JAZZ-2027',
  name: 'Summer Jazz Festival',
  venue: 'Riverside Park',
  category: 'Music',
  event_datetime: '2027-07-18T19:30:00.000Z',
  ticket_price: '45.50',
  available_seats: 24,
}

function renderAdminDashboard(user = { id: 7, role: 'admin' }) {
  return render(
    <AuthProvider initialToken="admin-access-token" initialUser={user}>
      <MemoryRouter initialEntries={['/admin']}>
        <Routes>
          <Route element={<AdminRoute />}>
            <Route element={<AdminDashboard />} path="/admin" />
          </Route>
          <Route element={<p>Access denied</p>} path="/forbidden" />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

async function loadEvent() {
  apiClient.get.mockResolvedValue({ data: [event] })
  renderAdminDashboard()
  await screen.findByText('Summer Jazz Festival')
}

async function fillEventForm(user, overrides = {}) {
  const values = {
    'Event code': 'JAZZ-2028',
    'Event name': 'Winter Jazz Night',
    Venue: 'Town Hall',
    Category: 'Music',
    'Event date and time': '2028-01-20T19:30',
    'Ticket price': '35.50',
    'Available seats': '80',
    ...overrides,
  }

  for (const [label, value] of Object.entries(values)) {
    await user.clear(screen.getByLabelText(label))
    await user.type(screen.getByLabelText(label), value)
  }
}

describe('AdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lets an authenticated admin access event management', async () => {
    apiClient.get.mockResolvedValue({ data: [] })

    renderAdminDashboard()

    expect(
      await screen.findByRole('heading', { name: 'Manage events' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create event' })).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledWith('/api/events', {
      headers: { Authorization: 'Bearer admin-access-token' },
    })
  })

  it('denies the dashboard to authenticated users without the admin role', () => {
    renderAdminDashboard({ id: 7, role: 'user' })

    expect(screen.getByText('Access denied')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Manage events' })).not.toBeInTheDocument()
    expect(apiClient.get).not.toHaveBeenCalled()
  })

  it('creates an event using the backend event endpoint', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [] })
    apiClient.post.mockResolvedValue({ data: { ...event, id: 13, name: 'Winter Jazz Night' } })
    renderAdminDashboard()
    await screen.findByRole('heading', { name: 'Manage events' })
    await fillEventForm(user)
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/events',
        {
          event_code: 'JAZZ-2028',
          name: 'Winter Jazz Night',
          venue: 'Town Hall',
          category: 'Music',
          event_datetime: new Date('2028-01-20T19:30').toISOString(),
          ticket_price: '35.50',
          available_seats: 80,
        },
        { headers: { Authorization: 'Bearer admin-access-token' } },
      )
    })
    expect(await screen.findByText('Winter Jazz Night')).toBeInTheDocument()
  })

  it('updates an event using its backend id', async () => {
    const user = userEvent.setup()
    await loadEvent()
    apiClient.put.mockResolvedValue({ data: { ...event, name: 'Updated Jazz Festival' } })

    await user.click(screen.getByRole('button', { name: 'Edit Summer Jazz Festival' }))
    await user.clear(screen.getByLabelText('Event name'))
    await user.type(screen.getByLabelText('Event name'), 'Updated Jazz Festival')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => {
      expect(apiClient.put).toHaveBeenCalledWith(
        '/api/events/12',
        expect.objectContaining({ name: 'Updated Jazz Festival' }),
        { headers: { Authorization: 'Bearer admin-access-token' } },
      )
    })
    expect(await screen.findByText('Updated Jazz Festival')).toBeInTheDocument()
  })

  it('deletes an event using its backend id', async () => {
    const user = userEvent.setup()
    await loadEvent()
    apiClient.delete.mockResolvedValue({ status: 204 })

    await user.click(screen.getByRole('button', { name: 'Delete Summer Jazz Festival' }))

    await waitFor(() => {
      expect(apiClient.delete).toHaveBeenCalledWith('/api/events/12', {
        headers: { Authorization: 'Bearer admin-access-token' },
      })
    })
    expect(screen.queryByText('Summer Jazz Festival')).not.toBeInTheDocument()
  })

  it('adds seats to an event using the backend add-seats endpoint', async () => {
    const user = userEvent.setup()
    await loadEvent()
    apiClient.post.mockResolvedValue({
      data: { ...event, available_seats: 29 },
    })
    const card = screen.getByRole('listitem')

    await user.type(
      within(card).getByLabelText('Seats to add for Summer Jazz Festival'),
      '5',
    )
    await user.click(within(card).getByRole('button', { name: 'Add seats' }))

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/events/12/add-seats',
        { seats: 5 },
        { headers: { Authorization: 'Bearer admin-access-token' } },
      )
    })
    expect(await screen.findByText('29 seats available')).toBeInTheDocument()
  })

  it('displays validation errors returned by the backend', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [] })
    apiClient.post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          detail: [{ msg: 'Value error, Text fields must not be empty.' }],
        },
      },
    })
    renderAdminDashboard()
    await screen.findByRole('heading', { name: 'Manage events' })
    await fillEventForm(user, { 'Event name': ' ' })
    await user.click(screen.getByRole('button', { name: 'Create event' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Value error, Text fields must not be empty.',
    )
  })

  it('shows loading and API error states while loading events', async () => {
    apiClient.get.mockReturnValueOnce(new Promise(() => {}))
    const { unmount } = renderAdminDashboard()
    expect(screen.getByRole('status')).toHaveTextContent('Loading events...')
    unmount()

    apiClient.get.mockRejectedValue({
      response: {
        status: 503,
        data: { detail: 'The event service is unavailable.' },
      },
    })
    renderAdminDashboard()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The event service is unavailable.',
    )
  })
})

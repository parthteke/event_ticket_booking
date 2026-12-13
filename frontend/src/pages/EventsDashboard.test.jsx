import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import apiClient from '../api/apiClient'
import { AuthProvider } from '../context/AuthProvider'
import EventsDashboard from './EventsDashboard'

vi.mock('../api/apiClient', () => ({
  default: {
    get: vi.fn(),
  },
}))

const event = {
  id: 12,
  event_code: 'JAZZ-2027',
  name: 'Summer Jazz Festival',
  venue: 'Riverside Park',
  category: 'Music',
  event_datetime: '2027-07-18T19:30:00+00:00',
  ticket_price: '45.50',
  available_seats: 24,
}

function renderDashboard() {
  return render(
    <AuthProvider
      initialToken="event-access-token"
      initialUser={{ id: 7, role: 'user' }}
    >
      <MemoryRouter>
        <EventsDashboard />
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('EventsDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads events from the authenticated events endpoint', async () => {
    apiClient.get.mockResolvedValue({ data: [event] })

    renderDashboard()

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledWith('/api/events', {
      headers: { Authorization: 'Bearer event-access-token' },
    })
  })

  it('displays the event details returned by the backend', async () => {
    apiClient.get.mockResolvedValue({ data: [event] })

    renderDashboard()

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(screen.getByText('JAZZ-2027')).toBeInTheDocument()
    expect(screen.getByText('Riverside Park')).toBeInTheDocument()
    expect(screen.getByText('Music')).toBeInTheDocument()
    expect(screen.getByText('45.50')).toBeInTheDocument()
    expect(screen.getByText('24 seats available')).toBeInTheDocument()
  })

  it('shows a loading state while the events request is pending', () => {
    apiClient.get.mockReturnValue(new Promise(() => {}))

    renderDashboard()

    expect(screen.getByRole('status')).toHaveTextContent('Loading events...')
  })

  it('shows an empty state when the backend returns no events', async () => {
    apiClient.get.mockResolvedValue({ data: [] })

    renderDashboard()

    expect(
      await screen.findByText('No upcoming events are available.'),
    ).toBeInTheDocument()
  })

  it('displays backend errors when loading events fails', async () => {
    apiClient.get.mockRejectedValue({
      response: {
        status: 503,
        data: { detail: 'The events service is unavailable.' },
      },
    })

    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The events service is unavailable.',
    )
  })

  it('formats the event date and treats zero available seats as sold out', async () => {
    const soldOutEvent = { ...event, available_seats: 0 }
    apiClient.get.mockResolvedValue({ data: [soldOutEvent] })
    const formattedDate = new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(soldOutEvent.event_datetime))

    renderDashboard()

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(screen.getByText(formattedDate)).toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
    expect(screen.queryByText('0 seats available')).not.toBeInTheDocument()
  })

  it('searches by event name using the backend search endpoint', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [event] })

    renderDashboard()

    await screen.findByText('Summer Jazz Festival')
    await user.type(screen.getByLabelText('Event name'), 'Jazz')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenNthCalledWith(2, '/api/events/search', {
        headers: { Authorization: 'Bearer event-access-token' },
        params: { name: 'Jazz' },
      })
    })
  })

  it('shows no matching results after a search returns an empty list', async () => {
    const user = userEvent.setup()
    apiClient.get
      .mockResolvedValueOnce({ data: [event] })
      .mockResolvedValueOnce({ data: [] })

    renderDashboard()

    await screen.findByText('Summer Jazz Festival')
    await user.type(screen.getByLabelText('Event name'), 'No match')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    expect(
      await screen.findByText('No upcoming events are available.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Summer Jazz Festival')).not.toBeInTheDocument()
  })

  it('clears search fields and reloads the unfiltered event list', async () => {
    const user = userEvent.setup()
    apiClient.get
      .mockResolvedValueOnce({ data: [event] })
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [event] })

    renderDashboard()

    await screen.findByText('Summer Jazz Festival')
    const nameInput = screen.getByLabelText('Event name')
    await user.type(nameInput, 'No match')
    await user.click(screen.getByRole('button', { name: 'Search events' }))
    await screen.findByText('No upcoming events are available.')

    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(nameInput).toHaveValue('')
    expect(apiClient.get).toHaveBeenNthCalledWith(3, '/api/events', {
      headers: { Authorization: 'Bearer event-access-token' },
    })
  })

  it('sends supported venue, category, date, and price filters only', async () => {
    const user = userEvent.setup()
    apiClient.get
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [event] })

    renderDashboard()

    await screen.findByText('No upcoming events are available.')
    await user.type(screen.getByLabelText('Venue'), 'Riverside')
    await user.type(screen.getByLabelText('Category'), 'Music')
    await user.type(screen.getByLabelText('Start date'), '2027-07-18')
    await user.type(screen.getByLabelText('End date'), '2027-07-19')
    await user.type(screen.getByLabelText('Minimum price'), '20')
    await user.type(screen.getByLabelText('Maximum price'), '60')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenNthCalledWith(2, '/api/events/search', {
      headers: { Authorization: 'Bearer event-access-token' },
      params: {
        venue: 'Riverside',
        category: 'Music',
        start_date: '2027-07-18T00:00:00.000Z',
        end_date: '2027-07-19T23:59:59.999999Z',
        min_price: '20',
        max_price: '60',
      },
    })
  })

  it('shows loading and API error states while searching', async () => {
    const user = userEvent.setup()
    let rejectSearch
    apiClient.get
      .mockResolvedValueOnce({ data: [event] })
      .mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            rejectSearch = reject
          }),
      )

    renderDashboard()

    await screen.findByText('Summer Jazz Festival')
    await user.type(screen.getByLabelText('Event name'), 'Jazz')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    expect(screen.getByRole('status')).toHaveTextContent('Loading events...')
    rejectSearch({
      response: {
        status: 503,
        data: { detail: 'The event search service is unavailable.' },
      },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The event search service is unavailable.',
    )
  })

  it('treats an empty search as a request for the unfiltered event list', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [event] })

    renderDashboard()

    await screen.findByText('Summer Jazz Festival')
    await user.click(screen.getByRole('button', { name: 'Search events' }))

    await waitFor(() => {
      expect(apiClient.get).toHaveBeenNthCalledWith(2, '/api/events', {
        headers: { Authorization: 'Bearer event-access-token' },
      })
    })
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/api/events/search',
      expect.anything(),
    )
  })
})

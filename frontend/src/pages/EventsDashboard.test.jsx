import { render, screen } from '@testing-library/react'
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
      <EventsDashboard />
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
})

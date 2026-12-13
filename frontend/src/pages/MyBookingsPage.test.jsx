import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import apiClient from '../api/apiClient'
import { AuthProvider } from '../context/AuthProvider'
import MyBookingsPage from './MyBookingsPage'

vi.mock('../api/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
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

const booking = {
  id: 32,
  user_id: 7,
  event_id: event.id,
  quantity: 3,
  total_price: '136.50',
  booking_date: '2026-06-01T10:00:00Z',
  status: 'confirmed',
  event,
}

function renderMyBookings() {
  return render(
    <AuthProvider
      initialToken="event-access-token"
      initialUser={{ id: 7, role: 'user' }}
    >
      <MyBookingsPage />
    </AuthProvider>,
  )
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("loads only the logged-in user's bookings", async () => {
    apiClient.get.mockResolvedValue({ data: [booking] })

    renderMyBookings()

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(apiClient.get).toHaveBeenCalledWith('/api/bookings', {
      headers: { Authorization: 'Bearer event-access-token' },
    })
  })

  it('displays the booking and event details returned by the backend', async () => {
    apiClient.get.mockResolvedValue({ data: [booking] })

    renderMyBookings()

    expect(await screen.findByText('Booking #32')).toBeInTheDocument()
    expect(screen.getByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(screen.getByText('Riverside Park')).toBeInTheDocument()
    expect(screen.getByText('3 tickets')).toBeInTheDocument()
    expect(screen.getByText('136.50')).toBeInTheDocument()
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
  })

  it('shows an empty state when the user has no bookings', async () => {
    apiClient.get.mockResolvedValue({ data: [] })

    renderMyBookings()

    expect(
      await screen.findByText("You haven't booked any events yet."),
    ).toBeInTheDocument()
  })

  it('shows a loading state while bookings are being fetched', () => {
    apiClient.get.mockReturnValue(new Promise(() => {}))

    renderMyBookings()

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading your bookings...',
    )
  })

  it('shows the backend error when loading bookings fails', async () => {
    apiClient.get.mockRejectedValue({
      response: {
        status: 503,
        data: { detail: 'Your bookings are temporarily unavailable.' },
      },
    })

    renderMyBookings()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your bookings are temporarily unavailable.',
    )
  })

  it('cancels an eligible booking using the authenticated cancellation endpoint', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [booking] })
    apiClient.post.mockResolvedValue({
      data: { ...booking, status: 'cancelled' },
    })

    renderMyBookings()
    await user.click(
      await screen.findByRole('button', { name: 'Cancel booking #32' }),
    )

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/bookings/32/cancel',
      null,
      { headers: { Authorization: 'Bearer event-access-token' } },
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booking #32 cancelled.',
    )
  })

  it('does not offer cancellation after the event has started', async () => {
    apiClient.get.mockResolvedValue({
      data: [
        {
          ...booking,
          event: { ...event, event_datetime: '2020-01-01T12:00:00Z' },
        },
      ],
    })

    renderMyBookings()

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(
      screen.getByText('Cancellation closed because this event has started.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Cancel booking #32' }),
    ).not.toBeInTheDocument()
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('prevents duplicate cancellation requests while one is pending', async () => {
    const user = userEvent.setup()
    let resolveCancellation
    apiClient.get.mockResolvedValue({ data: [booking] })
    apiClient.post.mockReturnValue(
      new Promise((resolve) => {
        resolveCancellation = resolve
      }),
    )

    renderMyBookings()
    const cancelButton = await screen.findByRole('button', {
      name: 'Cancel booking #32',
    })

    await user.click(cancelButton)
    expect(cancelButton).toBeDisabled()
    await user.click(cancelButton)
    expect(apiClient.post).toHaveBeenCalledTimes(1)

    resolveCancellation({ data: { ...booking, status: 'cancelled' } })
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
  })

  it('updates the displayed booking status from the cancellation response', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [booking] })
    apiClient.post.mockResolvedValue({
      data: { ...booking, status: 'cancelled' },
    })

    renderMyBookings()
    await user.click(
      await screen.findByRole('button', { name: 'Cancel booking #32' }),
    )

    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Cancel booking #32' }),
    ).not.toBeInTheDocument()
  })

  it('shows cancellation errors and leaves the booking confirmed', async () => {
    const user = userEvent.setup()
    apiClient.get.mockResolvedValue({ data: [booking] })
    apiClient.post.mockRejectedValue({
      response: {
        status: 409,
        data: { detail: 'Bookings cannot be cancelled after the event starts.' },
      },
    })

    renderMyBookings()
    await user.click(
      await screen.findByRole('button', { name: 'Cancel booking #32' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bookings cannot be cancelled after the event starts.',
    )
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
  })

  it("does not offer cancellation for a booking owned by another user", async () => {
    apiClient.get.mockResolvedValue({
      data: [{ ...booking, user_id: 999 }],
    })

    renderMyBookings()

    expect(await screen.findByText('Summer Jazz Festival')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Cancel booking #32' }),
    ).not.toBeInTheDocument()
    expect(apiClient.post).not.toHaveBeenCalled()
  })
})

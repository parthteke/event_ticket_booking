import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import apiClient from '../api/apiClient'
import { AuthProvider } from '../context/AuthProvider'
import BookingForm from './BookingForm'

vi.mock('../api/apiClient', () => ({
  default: {
    post: vi.fn(),
  },
}))

const event = {
  id: 12,
  name: 'Summer Jazz Festival',
  event_datetime: '2027-07-18T19:30:00+00:00',
  ticket_price: '45.50',
  available_seats: 24,
}

const booking = {
  id: 91,
  user_id: 7,
  event_id: event.id,
  quantity: 1,
  total_price: '45.50',
  booking_date: '2027-06-01T10:00:00Z',
  status: 'confirmed',
}

function renderBookingForm({
  eventDetails = event,
  token = 'event-access-token',
} = {}) {
  return render(
    <AuthProvider
      initialToken={token}
      initialUser={token ? { id: 7, role: 'user' } : null}
    >
      <BookingForm event={eventDetails} />
    </AuthProvider>,
  )
}

describe('BookingForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiClient.post.mockResolvedValue({ data: booking })
  })

  it('books a ticket and confirms the booking returned by the API', async () => {
    const user = userEvent.setup()
    renderBookingForm()

    await user.click(screen.getByRole('button', { name: 'Book tickets' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booking confirmed',
    )
    expect(screen.getByRole('status')).toHaveTextContent('Booking #91')
    expect(screen.getByRole('status')).toHaveTextContent('45.50')
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/events/12/book',
      { quantity: 1 },
      { headers: { Authorization: 'Bearer event-access-token' } },
    )
  })

  it('sends a selected valid ticket quantity to the booking endpoint', async () => {
    const user = userEvent.setup()
    renderBookingForm()
    const quantity = screen.getByRole('spinbutton', { name: 'Ticket quantity' })

    await user.clear(quantity)
    await user.type(quantity, '3')
    await user.click(screen.getByRole('button', { name: 'Book tickets' }))

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/events/12/book',
        { quantity: 3 },
        expect.anything(),
      )
    })
  })

  it('rejects a quantity below one before sending a request', async () => {
    const user = userEvent.setup()
    renderBookingForm()
    const quantity = screen.getByRole('spinbutton', { name: 'Ticket quantity' })

    await user.clear(quantity)
    await user.type(quantity, '0')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose at least one ticket.',
    )
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('rejects a quantity greater than the event availability', async () => {
    const user = userEvent.setup()
    renderBookingForm()
    const quantity = screen.getByRole('spinbutton', { name: 'Ticket quantity' })

    await user.clear(quantity)
    await user.type(quantity, '25')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Only 24 tickets are available.',
    )
    expect(apiClient.post).not.toHaveBeenCalled()
  })

  it('disables booking for a sold-out event', () => {
    renderBookingForm({ eventDetails: { ...event, available_seats: 0 } })

    expect(
      screen.getByRole('button', { name: 'Tickets unavailable' }),
    ).toBeDisabled()
  })

  it('disables booking when the event has already started', () => {
    renderBookingForm({
      eventDetails: { ...event, event_datetime: '2020-01-01T12:00:00Z' },
    })

    expect(
      screen.getByRole('button', { name: 'Booking closed' }),
    ).toBeDisabled()
  })

  it('requires authentication before allowing a booking', () => {
    renderBookingForm({ token: null })

    expect(
      screen.getByRole('button', { name: 'Sign in to book' }),
    ).toBeDisabled()
    expect(screen.getByText('Sign in to book tickets for this event.'))
      .toBeInTheDocument()
  })

  it('shows a backend booking error without losing the form', async () => {
    const user = userEvent.setup()
    apiClient.post.mockRejectedValue({
      response: {
        status: 409,
        data: { detail: 'Requested ticket quantity exceeds the available seats.' },
      },
    })
    renderBookingForm()

    await user.click(screen.getByRole('button', { name: 'Book tickets' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Requested ticket quantity exceeds the available seats.',
    )
    expect(screen.getByRole('spinbutton', { name: 'Ticket quantity' }))
      .toBeInTheDocument()
  })

  it('prevents duplicate submissions while a booking request is pending', async () => {
    const user = userEvent.setup()
    let resolveBooking
    apiClient.post.mockReturnValue(
      new Promise((resolve) => {
        resolveBooking = resolve
      }),
    )
    renderBookingForm()
    const submit = screen.getByRole('button', { name: 'Book tickets' })

    await user.click(submit)
    expect(submit).toBeDisabled()
    await user.click(submit)
    expect(apiClient.post).toHaveBeenCalledTimes(1)

    resolveBooking({ data: booking })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Booking confirmed',
    )
  })
})

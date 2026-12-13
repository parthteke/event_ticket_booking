import { useEffect, useRef, useState } from 'react'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import { useAuth } from '../context/authContext'

function getQuantityError(value, availableSeats) {
  if (!Number.isInteger(Number(value)) || Number(value) < 1) {
    return 'Choose at least one ticket.'
  }
  if (Number(value) > availableSeats) {
    return `Only ${availableSeats} tickets are available.`
  }
  return ''
}

function BookingForm({ event }) {
  const { token } = useAuth()
  const [quantity, setQuantity] = useState('1')
  const [quantityError, setQuantityError] = useState('')
  const [bookingError, setBookingError] = useState('')
  const [booking, setBooking] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const isSubmittingRef = useRef(false)
  const startsAt = new Date(event.event_datetime).getTime()
  const hasStarted =
    currentTime !== null && !Number.isNaN(startsAt) && startsAt <= currentTime
  const isSoldOut = event.available_seats < 1
  const isUnavailable = isSoldOut || hasStarted
  const canBook = Boolean(token) && !isUnavailable
  const quantityErrorId = `booking-quantity-error-${event.id}`

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setCurrentTime(Date.now())
    }, 30_000)
    return () => window.clearInterval(intervalId)
  }, [])

  function handleQuantityChange(eventObject) {
    const value = eventObject.target.value
    setQuantity(value)
    setQuantityError(getQuantityError(value, event.available_seats))
    setBookingError('')
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault()
    if (isSubmittingRef.current || !canBook) {
      return
    }

    const validationError = getQuantityError(quantity, event.available_seats)
    if (validationError) {
      setQuantityError(validationError)
      return
    }

    isSubmittingRef.current = true
    setIsSubmitting(true)
    setBookingError('')
    try {
      const response = await apiClient.post(
        `/api/events/${event.id}/book`,
        { quantity: Number(quantity) },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setBooking(response.data)
    } catch (error) {
      setBookingError(
        getApiErrorMessage(error, 'Unable to book tickets. Please try again.'),
      )
    } finally {
      isSubmittingRef.current = false
      setIsSubmitting(false)
    }
  }

  if (booking) {
    return (
      <section
        aria-label="Booking confirmation"
        className="mt-5 grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
        role="status"
      >
        <h3 className="font-semibold">Booking confirmed</h3>
        <p className="text-sm">Booking #{booking.id}</p>
        <p className="text-sm">
          {booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'} ·
          {' '}{booking.total_price}
        </p>
        <p className="text-sm">Status: {booking.status}</p>
      </section>
    )
  }

  let submitLabel = 'Book tickets'
  if (isSoldOut) {
    submitLabel = 'Tickets unavailable'
  } else if (hasStarted) {
    submitLabel = 'Booking closed'
  } else if (!token) {
    submitLabel = 'Sign in to book'
  } else if (isSubmitting) {
    submitLabel = 'Booking...'
  }

  return (
    <form
      aria-busy={isSubmitting}
      className="mt-5 grid gap-3 border-t border-slate-200 pt-4"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="grid gap-1.5">
        <label
          className="text-sm font-semibold text-slate-800"
          htmlFor={`booking-quantity-${event.id}`}
        >
          Ticket quantity
        </label>
        <input
          aria-describedby={quantityError ? quantityErrorId : undefined}
          aria-invalid={Boolean(quantityError)}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus-visible:ring-red-200 disabled:cursor-not-allowed disabled:bg-slate-100 sm:text-sm"
          disabled={!canBook || isSubmitting}
          id={`booking-quantity-${event.id}`}
          max={event.available_seats}
          min="1"
          name="quantity"
          onChange={handleQuantityChange}
          required
          step="1"
          type="number"
          value={quantity}
        />
        {quantityError && (
          <p className="text-sm text-red-700" id={quantityErrorId} role="alert">
            {quantityError}
          </p>
        )}
      </div>
      {!token && (
        <p className="text-sm leading-5 text-slate-600">
          Sign in to book tickets for this event.
        </p>
      )}
      {hasStarted && (
        <p className="text-sm leading-5 text-slate-600">
          This event has started. Booking is closed.
        </p>
      )}
      {bookingError && (
        <p className="text-sm leading-5 text-red-700" role="alert">
          {bookingError}
        </p>
      )}
      <button
        className="min-h-11 w-full rounded-lg bg-blue-700 px-4 py-2.5 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 sm:w-auto"
        disabled={!canBook || isSubmitting || Boolean(quantityError)}
        type="submit"
      >
        {submitLabel}
      </button>
    </form>
  )
}

export default BookingForm

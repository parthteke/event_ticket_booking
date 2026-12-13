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
        className="booking-confirmation"
        role="status"
      >
        <h3>Booking confirmed</h3>
        <p>Booking #{booking.id}</p>
        <p>
          {booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'} ·
          {' '}{booking.total_price}
        </p>
        <p>Status: {booking.status}</p>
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
    <form className="booking-form" onSubmit={handleSubmit} noValidate>
      <div className="booking-form__quantity">
        <label htmlFor={`booking-quantity-${event.id}`}>Ticket quantity</label>
        <input
          aria-describedby={quantityError ? quantityErrorId : undefined}
          aria-invalid={Boolean(quantityError)}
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
          <p className="booking-form__error" id={quantityErrorId} role="alert">
            {quantityError}
          </p>
        )}
      </div>
      {!token && (
        <p className="booking-form__help">
          Sign in to book tickets for this event.
        </p>
      )}
      {hasStarted && (
        <p className="booking-form__help">
          This event has started. Booking is closed.
        </p>
      )}
      {bookingError && (
        <p className="booking-form__error" role="alert">
          {bookingError}
        </p>
      )}
      <button
        className="booking-form__submit"
        disabled={!canBook || isSubmitting || Boolean(quantityError)}
        type="submit"
      >
        {submitLabel}
      </button>
    </form>
  )
}

export default BookingForm

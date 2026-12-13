import { useCallback, useEffect, useRef, useState } from 'react'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import BookingCard from '../components/BookingCard'
import { ErrorState, LoadingState } from '../components/StateComponents'
import { useAuth } from '../context/authContext'

function MyBookingsPage() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [requestError, setRequestError] = useState('')
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [cancellingIds, setCancellingIds] = useState(() => new Set())
  const [cancellationErrors, setCancellationErrors] = useState({})
  const [confirmation, setConfirmation] = useState('')
  const cancellationRequests = useRef(new Set())

  useEffect(() => {
    let isActive = true

    async function loadBookings() {
      try {
        if (!token) {
          throw new Error('You must be logged in to view your bookings.')
        }

        const response = await apiClient.get('/api/bookings', {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (!Array.isArray(response.data)) {
          throw new Error('The bookings service returned an invalid response.')
        }
        if (isActive) {
          setBookings(response.data)
          setRequestError('')
        }
      } catch (error) {
        if (isActive) {
          setRequestError(
            getApiErrorMessage(error, 'Unable to load your bookings. Please try again.'),
          )
        }
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    loadBookings()
    return () => {
      isActive = false
    }
  }, [token])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setCurrentTime(Date.now())
    }, 30_000)
    return () => window.clearInterval(intervalId)
  }, [])

  const handleCancel = useCallback(async (booking) => {
    const eventStart = new Date(booking.event.event_datetime).getTime()
    if (
      !token ||
      !user ||
      booking.user_id !== user.id ||
      booking.status !== 'confirmed' ||
      !Number.isFinite(eventStart) ||
      eventStart <= Date.now() ||
      cancellationRequests.current.has(booking.id)
    ) {
      return
    }

    cancellationRequests.current.add(booking.id)
    setCancellingIds((currentIds) => new Set(currentIds).add(booking.id))
    setCancellationErrors((currentErrors) => ({
      ...currentErrors,
      [booking.id]: '',
    }))
    setConfirmation('')

    try {
      const response = await apiClient.post(
        `/api/bookings/${booking.id}/cancel`,
        null,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      const updatedBooking = response.data
      if (
        updatedBooking?.id !== booking.id ||
        updatedBooking.user_id !== user.id ||
        updatedBooking.status !== 'cancelled'
      ) {
        throw new Error('The cancellation service returned an invalid response.')
      }

      setBookings((currentBookings) =>
        currentBookings.map((currentBooking) =>
          currentBooking.id === booking.id
            ? { ...currentBooking, ...updatedBooking }
            : currentBooking,
        ),
      )
      setConfirmation(`Booking #${booking.id} cancelled.`)
    } catch (error) {
      setCancellationErrors((currentErrors) => ({
        ...currentErrors,
        [booking.id]: getApiErrorMessage(
          error,
          'Unable to cancel this booking. Please try again.',
        ),
      }))
    } finally {
      cancellationRequests.current.delete(booking.id)
      setCancellingIds((currentIds) => {
        const nextIds = new Set(currentIds)
        nextIds.delete(booking.id)
        return nextIds
      })
    }
  }, [token, user])

  const isBusy = isLoading

  return (
    <main
      aria-busy={isBusy}
      aria-labelledby="bookings-heading"
      className="events-dashboard"
    >
      <header className="events-dashboard__header">
        <p className="events-dashboard__eyebrow">Your tickets</p>
        <h1 id="bookings-heading">My Bookings</h1>
        <p>Review your bookings and manage eligible cancellations.</p>
      </header>
      {confirmation && (
        <p className="booking-confirmation-message" role="status">
          {confirmation}
        </p>
      )}
      {isBusy && <LoadingState message="Loading your bookings..." />}
      {!isBusy && requestError && <ErrorState message={requestError} />}
      {!isBusy && !requestError && bookings.length === 0 && (
        <p className="events-dashboard__empty">
          You haven't booked any events yet.
        </p>
      )}
      {!isBusy && !requestError && bookings.length > 0 && (
        <ul aria-label="Your bookings" className="events-grid">
          {bookings.map((booking) => (
            <li key={booking.id}>
              <BookingCard
                booking={booking}
                cancellationError={cancellationErrors[booking.id]}
                currentTime={currentTime}
                isCancelling={cancellingIds.has(booking.id)}
                onCancel={handleCancel}
                userId={user?.id}
              />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default MyBookingsPage

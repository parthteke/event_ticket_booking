import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import EventCard from '../components/EventCard'
import EventSearchControls from '../components/EventSearchControls'
import { ErrorState, LoadingState } from '../components/StateComponents'
import { useAuth } from '../context/authContext'

function EventsDashboard() {
  const { token, user } = useAuth()
  const [events, setEvents] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [requestError, setRequestError] = useState('')
  const requestId = useRef(0)

  const fetchEvents = useCallback(
    async (filters = {}) => {
      if (!token) {
        throw new Error('You must be logged in to view upcoming events.')
      }

      const hasFilters = Object.keys(filters).length > 0
      const response = await apiClient.get(
        hasFilters ? '/api/events/search' : '/api/events',
        {
          headers: { Authorization: `Bearer ${token}` },
          ...(hasFilters ? { params: filters } : {}),
        },
      )

      if (!Array.isArray(response.data)) {
        throw new Error('The events service returned an invalid response.')
      }

      return response.data
    },
    [token],
  )

  useEffect(() => {
    const currentRequestId = ++requestId.current

    async function loadInitialEvents() {
      try {
        const eventResults = await fetchEvents()
        if (requestId.current === currentRequestId) {
          setEvents(eventResults)
          setRequestError('')
        }
      } catch (error) {
        if (requestId.current === currentRequestId) {
          setRequestError(
            getApiErrorMessage(error, 'Unable to load events. Please try again.'),
          )
        }
      } finally {
        if (requestId.current === currentRequestId) {
          setIsLoading(false)
        }
      }
    }

    loadInitialEvents()

    return () => {
      requestId.current += 1
    }
  }, [fetchEvents])

  const handleSearch = useCallback(async (filters) => {
    const currentRequestId = ++requestId.current
    setIsLoading(true)
    setRequestError('')

    try {
      const eventResults = await fetchEvents(filters)
      if (requestId.current === currentRequestId) {
        setEvents(eventResults)
      }
    } catch (error) {
      if (requestId.current === currentRequestId) {
        setRequestError(
          getApiErrorMessage(error, 'Unable to load events. Please try again.'),
        )
      }
    } finally {
      if (requestId.current === currentRequestId) {
        setIsLoading(false)
      }
    }
  }, [fetchEvents])

  const isBusy = Boolean(token) && isLoading
  const errorMessage = token
    ? requestError
    : 'You must be logged in to view upcoming events.'

  return (
    <main
      aria-busy={isBusy}
      aria-labelledby="events-heading"
      className="events-dashboard"
    >
      <header className="events-dashboard__header">
        <p className="events-dashboard__eyebrow">Discover what's next</p>
        <h1 id="events-heading">Upcoming events</h1>
        <p>Explore the events happening soon.</p>
        <Link className="events-dashboard__bookings-link" to="/bookings">
          My bookings
        </Link>
        {user?.role === 'admin' && (
          <Link className="events-dashboard__admin-link" to="/admin">
            Manage events
          </Link>
        )}
      </header>
      <EventSearchControls onSearch={handleSearch} />
      {isBusy && <LoadingState message="Loading events..." />}
      {!isBusy && errorMessage && <ErrorState message={errorMessage} />}
      {!isBusy && !errorMessage && events.length === 0 && (
        <p className="events-dashboard__empty">
          No upcoming events are available.
        </p>
      )}
      {!isBusy && !errorMessage && events.length > 0 && (
        <ul aria-label="Upcoming events" className="events-grid">
          {events.map((event) => (
            <li key={event.id}>
              <EventCard event={event} />
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default EventsDashboard

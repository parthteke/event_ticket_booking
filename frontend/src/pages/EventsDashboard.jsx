import { useCallback, useEffect, useRef, useState } from 'react'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import EventCard from '../components/EventCard'
import EventSearchControls from '../components/EventSearchControls'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/StateComponents'
import { useAuth } from '../context/authContext'

function EventsDashboard() {
  const { token } = useAuth()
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
      className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12"
    >
      <header className="mb-7 max-w-3xl sm:mb-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-blue-700">
          Discover what's next
        </p>
        <h1
          className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl"
          id="events-heading"
        >
          Upcoming events
        </h1>
        <p className="mt-2 text-base leading-7 text-slate-600">
          Explore the events happening soon.
        </p>
      </header>
      <EventSearchControls onSearch={handleSearch} />
      {isBusy && <LoadingState message="Loading events..." />}
      {!isBusy && errorMessage && <ErrorState message={errorMessage} />}
      {!isBusy && !errorMessage && events.length === 0 && (
        <EmptyState title="No upcoming events are available." />
      )}
      {!isBusy && !errorMessage && events.length > 0 && (
        <ul
          aria-label="Upcoming events"
          className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3"
        >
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

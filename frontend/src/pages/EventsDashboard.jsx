import { useEffect, useState } from 'react'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import EventCard from '../components/EventCard'
import { ErrorState, LoadingState } from '../components/StateComponents'
import { useAuth } from '../context/authContext'

function EventsDashboard() {
  const { token } = useAuth()
  const [events, setEvents] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [requestError, setRequestError] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadEvents() {
      if (!token) {
        setRequestError('You must be logged in to view upcoming events.')
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setRequestError('')

      try {
        const response = await apiClient.get('/api/events', {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!Array.isArray(response.data)) {
          throw new Error('The events service returned an invalid response.')
        }

        if (isMounted) {
          setEvents(response.data)
        }
      } catch (error) {
        if (isMounted) {
          setRequestError(
            getApiErrorMessage(
              error,
              'Unable to load upcoming events. Please try again.',
            ),
          )
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadEvents()

    return () => {
      isMounted = false
    }
  }, [token])

  return (
    <main
      aria-busy={isLoading}
      aria-labelledby="events-heading"
      className="events-dashboard"
    >
      <header className="events-dashboard__header">
        <p className="events-dashboard__eyebrow">Discover what's next</p>
        <h1 id="events-heading">Upcoming events</h1>
        <p>Explore the events happening soon.</p>
      </header>
      {isLoading && <LoadingState message="Loading events..." />}
      {!isLoading && requestError && <ErrorState message={requestError} />}
      {!isLoading && !requestError && events.length === 0 && (
        <p className="events-dashboard__empty">
          No upcoming events are available.
        </p>
      )}
      {!isLoading && !requestError && events.length > 0 && (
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

import { useCallback, useEffect, useState } from 'react'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import EventForm from '../components/EventForm'
import { ErrorState, LoadingState } from '../components/StateComponents'
import { useAuth } from '../context/authContext'

function AdminDashboard() {
  const { token } = useAuth()
  const [events, setEvents] = useState([])
  const [editingEvent, setEditingEvent] = useState(null)
  const [seatCounts, setSeatCounts] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const requestConfig = useCallback(
    () => ({
      headers: { Authorization: `Bearer ${token}` },
    }),
    [token],
  )

  useEffect(() => {
    let active = true

    async function loadEvents() {
      try {
        if (!token) {
          throw new Error('You must be logged in to manage events.')
        }

        const response = await apiClient.get('/api/events', requestConfig())
        if (!Array.isArray(response.data)) {
          throw new Error('The events service returned an invalid response.')
        }
        if (active) {
          setEvents(response.data)
        }
      } catch (error) {
        if (active) {
          setErrorMessage(
            getApiErrorMessage(error, 'Unable to load events. Please try again.'),
          )
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadEvents()
    return () => {
      active = false
    }
  }, [requestConfig, token])

  async function saveEvent(payload) {
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      const response = editingEvent
        ? await apiClient.put(
            `/api/events/${editingEvent.id}`,
            payload,
            requestConfig(),
          )
        : await apiClient.post('/api/events', payload, requestConfig())

      setEvents((currentEvents) =>
        editingEvent
          ? currentEvents.map((event) =>
              event.id === response.data.id ? response.data : event,
            )
          : [response.data, ...currentEvents],
      )
      setEditingEvent(null)
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Unable to save the event. Please try again.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function deleteEvent(event) {
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      await apiClient.delete(`/api/events/${event.id}`, requestConfig())
      setEvents((currentEvents) =>
        currentEvents.filter((currentEvent) => currentEvent.id !== event.id),
      )
      if (editingEvent?.id === event.id) {
        setEditingEvent(null)
      }
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Unable to delete the event. Please try again.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function addSeats(event) {
    const seats = Number(seatCounts[event.id])
    if (!Number.isInteger(seats) || seats <= 0) {
      setErrorMessage('Enter a positive whole number of seats to add.')
      return
    }

    setErrorMessage('')
    setIsSubmitting(true)

    try {
      const response = await apiClient.post(
        `/api/events/${event.id}/add-seats`,
        { seats },
        requestConfig(),
      )
      setEvents((currentEvents) =>
        currentEvents.map((currentEvent) =>
          currentEvent.id === response.data.id ? response.data : currentEvent,
        ),
      )
      setSeatCounts((currentCounts) => ({ ...currentCounts, [event.id]: '' }))
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, 'Unable to add seats. Please try again.'),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main
      aria-busy={isLoading || isSubmitting}
      aria-labelledby="admin-events-heading"
      className="admin-dashboard"
    >
      <header className="admin-dashboard__header">
        <p className="admin-dashboard__eyebrow">Administrator tools</p>
        <h1 id="admin-events-heading">Manage events</h1>
        <p>Create, update, and manage event capacity.</p>
      </header>

      {errorMessage && <ErrorState message={errorMessage} />}

      <EventForm
        event={editingEvent}
        isSubmitting={isSubmitting}
        key={editingEvent?.id ?? 'new'}
        onCancel={() => setEditingEvent(null)}
        onSubmit={saveEvent}
      />

      {isLoading && <LoadingState message="Loading events..." />}
      {!isLoading && events.length === 0 && (
        <p className="admin-dashboard__empty">No events are available to manage.</p>
      )}
      {!isLoading && events.length > 0 && (
        <ul aria-label="Manageable events" className="admin-events">
          {events.map((event) => (
            <li className="admin-event" key={event.id}>
              <div className="admin-event__details">
                <h2>{event.name}</h2>
                <p>
                  {event.event_code} · {event.category} · {event.venue}
                </p>
                <p>
                  {event.available_seats} seats available
                </p>
                <p>Ticket price: ${event.ticket_price}</p>
              </div>
              <div className="admin-event__actions">
                <button
                  disabled={isSubmitting}
                  onClick={() => setEditingEvent(event)}
                  type="button"
                >
                  Edit {event.name}
                </button>
                <button
                  disabled={isSubmitting}
                  onClick={() => deleteEvent(event)}
                  type="button"
                >
                  Delete {event.name}
                </button>
              </div>
              <form
                className="admin-event__seats"
                onSubmit={(submitEvent) => {
                  submitEvent.preventDefault()
                  addSeats(event)
                }}
              >
                <label htmlFor={`seat-count-${event.id}`}>
                  Seats to add for {event.name}
                </label>
                <input
                  id={`seat-count-${event.id}`}
                  min="1"
                  onChange={(changeEvent) =>
                    setSeatCounts((currentCounts) => ({
                      ...currentCounts,
                      [event.id]: changeEvent.target.value,
                    }))
                  }
                  required
                  step="1"
                  type="number"
                  value={seatCounts[event.id] ?? ''}
                />
                <button disabled={isSubmitting} type="submit">
                  Add seats
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

export default AdminDashboard

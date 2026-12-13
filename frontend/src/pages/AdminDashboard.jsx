import { useCallback, useEffect, useState } from 'react'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import EventForm from '../components/EventForm'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/StateComponents'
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
      className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12"
    >
      <header className="mb-7 max-w-3xl sm:mb-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-blue-700">
          Administrator tools
        </p>
        <h1
          className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl"
          id="admin-events-heading"
        >
          Manage events
        </h1>
        <p className="mt-2 text-base leading-7 text-slate-600">
          Create, update, and manage event capacity.
        </p>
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
        <EmptyState title="No events are available to manage." />
      )}
      {!isLoading && events.length > 0 && (
        <ul aria-label="Manageable events" className="grid list-none gap-4 p-0">
          {events.map((event) => (
            <li
              className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:grid-cols-[minmax(0,1fr)_auto]"
              key={event.id}
            >
              <div className="min-w-0">
                <h2 className="break-words text-lg font-bold text-slate-950">
                  {event.name}
                </h2>
                <p className="mt-2 break-words text-sm text-slate-600">
                  {event.event_code} · {event.category} · {event.venue}
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  {event.available_seats} seats available
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  Ticket price: ${event.ticket_price}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
                <button
                  className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
                  disabled={isSubmitting}
                  onClick={() => setEditingEvent(event)}
                  type="button"
                >
                  Edit {event.name}
                </button>
                <button
                  className="min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-60"
                  disabled={isSubmitting}
                  onClick={() => deleteEvent(event)}
                  type="button"
                >
                  Delete {event.name}
                </button>
              </div>
              <form
                aria-label={`Add seats for ${event.name}`}
                className="grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end lg:col-span-2"
                onSubmit={(submitEvent) => {
                  submitEvent.preventDefault()
                  addSeats(event)
                }}
              >
                <label
                  className="text-sm font-semibold text-slate-800 sm:col-span-3"
                  htmlFor={`seat-count-${event.id}`}
                  id={`seat-count-label-${event.id}`}
                >
                  Seats to add for {event.name}
                </label>
                <input
                  className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 sm:text-sm"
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
                <button
                  className="min-h-11 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
                  disabled={isSubmitting}
                  type="submit"
                >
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

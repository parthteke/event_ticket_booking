import { useState } from 'react'
import { FormField } from './FormField'

const EMPTY_EVENT = {
  event_code: '',
  name: '',
  venue: '',
  category: '',
  event_datetime: '',
  ticket_price: '',
  available_seats: '',
}

function toLocalDateTime(value) {
  if (!value) {
    return ''
  }

  const date = new Date(value)
  const timezoneOffset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 16)
}

function getEventValues(event) {
  return event
    ? {
        event_code: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        event_datetime: toLocalDateTime(event.event_datetime),
        ticket_price: String(event.ticket_price),
        available_seats: String(event.available_seats),
      }
    : EMPTY_EVENT
}

function EventForm({ event, isSubmitting, onCancel, onSubmit }) {
  const [values, setValues] = useState(() => getEventValues(event))

  function updateField(field, value) {
    setValues((currentValues) => ({ ...currentValues, [field]: value }))
  }

  function handleSubmit(submitEvent) {
    submitEvent.preventDefault()
    onSubmit({
      ...values,
      event_datetime: new Date(values.event_datetime).toISOString(),
      available_seats: Number(values.available_seats),
    })
  }

  const editing = Boolean(event)

  return (
    <form className="admin-event-form" onSubmit={handleSubmit}>
      <h2>{editing ? 'Edit event' : 'Create an event'}</h2>
      <div className="admin-event-form__fields">
        <FormField
          autoComplete="off"
          id="admin-event-code"
          label="Event code"
          maxLength={50}
          onChange={(changeEvent) =>
            updateField('event_code', changeEvent.target.value)
          }
          required
          value={values.event_code}
        />
        <FormField
          autoComplete="off"
          id="admin-event-name"
          label="Event name"
          maxLength={255}
          onChange={(changeEvent) =>
            updateField('name', changeEvent.target.value)
          }
          required
          value={values.name}
        />
        <FormField
          autoComplete="off"
          id="admin-event-venue"
          label="Venue"
          maxLength={255}
          onChange={(changeEvent) =>
            updateField('venue', changeEvent.target.value)
          }
          required
          value={values.venue}
        />
        <FormField
          autoComplete="off"
          id="admin-event-category"
          label="Category"
          maxLength={50}
          onChange={(changeEvent) =>
            updateField('category', changeEvent.target.value)
          }
          required
          value={values.category}
        />
        <FormField
          id="admin-event-datetime"
          label="Event date and time"
          onChange={(changeEvent) =>
            updateField('event_datetime', changeEvent.target.value)
          }
          required
          type="datetime-local"
          value={values.event_datetime}
        />
        <FormField
          id="admin-event-price"
          label="Ticket price"
          min="0"
          onChange={(changeEvent) =>
            updateField('ticket_price', changeEvent.target.value)
          }
          required
          step="0.01"
          type="number"
          value={values.ticket_price}
        />
        <FormField
          id="admin-event-seats"
          label="Available seats"
          min="0"
          onChange={(changeEvent) =>
            updateField('available_seats', changeEvent.target.value)
          }
          required
          step="1"
          type="number"
          value={values.available_seats}
        />
      </div>
      <div className="admin-event-form__actions">
        <button disabled={isSubmitting} type="submit">
          {isSubmitting
            ? 'Saving...'
            : editing
              ? 'Save changes'
              : 'Create event'}
        </button>
        {editing && (
          <button
            disabled={isSubmitting}
            onClick={onCancel}
            type="button"
          >
            Cancel editing
          </button>
        )}
      </div>
    </form>
  )
}

export default EventForm

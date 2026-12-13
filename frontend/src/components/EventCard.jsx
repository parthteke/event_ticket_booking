import BookingForm from './BookingForm'

const eventDateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function EventCard({ event }) {
  const date = new Date(event.event_datetime)
  const formattedDate = Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : eventDateFormatter.format(date)

  return (
    <article
      aria-labelledby={`event-title-${event.id}`}
      className="event-card"
    >
      <div className="event-card__header">
        <p className="event-card__category">{event.category}</p>
        <p className="event-card__code">{event.event_code}</p>
      </div>
      <h2 id={`event-title-${event.id}`}>{event.name}</h2>
      <dl className="event-card__details">
        <div>
          <dt>Venue</dt>
          <dd>{event.venue}</dd>
        </div>
        <div>
          <dt>Date and time</dt>
          <dd>
            <time dateTime={event.event_datetime}>
              {formattedDate}
            </time>
          </dd>
        </div>
        <div>
          <dt>Ticket price</dt>
          <dd>{event.ticket_price}</dd>
        </div>
        <div>
          <dt>Availability</dt>
          <dd>
            {event.available_seats === 0
              ? 'Sold out'
              : `${event.available_seats} seats available`}
          </dd>
        </div>
      </dl>
      <BookingForm event={event} />
    </article>
  )
}

export default EventCard

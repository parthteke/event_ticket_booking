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
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-blue-800">
          {event.category}
        </p>
        <p className="break-all text-xs font-medium text-slate-500">
          {event.event_code}
        </p>
      </div>
      <h2
        className="my-4 text-xl font-bold leading-snug text-slate-950"
        id={`event-title-${event.id}`}
      >
        {event.name}
      </h2>
      <dl className="grid gap-3">
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Venue
          </dt>
          <dd className="break-words text-sm text-slate-800">{event.venue}</dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Date and time
          </dt>
          <dd className="text-sm text-slate-800">
            <time dateTime={event.event_datetime}>
              {formattedDate}
            </time>
          </dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Ticket price
          </dt>
          <dd className="text-sm font-semibold text-slate-900">{event.ticket_price}</dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Availability
          </dt>
          <dd className="text-sm text-slate-800">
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

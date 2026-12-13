function formatStatus(status) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function BookingCard({
  booking,
  userId,
  currentTime,
  isCancelling,
  cancellationError,
  onCancel,
}) {
  const startsAt = new Date(booking.event.event_datetime).getTime()
  const hasValidStart = Number.isFinite(startsAt)
  const hasStarted = !Number.isNaN(startsAt) && startsAt <= currentTime
  const isOwner = booking.user_id === userId
  const canCancel =
    isOwner &&
    booking.status === 'confirmed' &&
    hasValidStart &&
    !hasStarted
  const formattedEventDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(booking.event.event_datetime))
  const formattedBookingDate = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(booking.booking_date))

  return (
    <article aria-labelledby={`booking-title-${booking.id}`} className="event-card">
      <header className="booking-card__header">
        <p>Booking #{booking.id}</p>
        <p className="booking-card__status">{formatStatus(booking.status)}</p>
      </header>
      <h2 id={`booking-title-${booking.id}`}>{booking.event.name}</h2>
      <dl className="event-card__details">
        <div>
          <dt>Venue</dt>
          <dd>{booking.event.venue}</dd>
        </div>
        <div>
          <dt>Event date</dt>
          <dd>
            <time dateTime={booking.event.event_datetime}>
              {formattedEventDate}
            </time>
          </dd>
        </div>
        <div>
          <dt>Booked on</dt>
          <dd>
            <time dateTime={booking.booking_date}>{formattedBookingDate}</time>
          </dd>
        </div>
        <div>
          <dt>Tickets</dt>
          <dd>{booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'}</dd>
        </div>
        <div>
          <dt>Total paid</dt>
          <dd>{booking.total_price}</dd>
        </div>
      </dl>
      {canCancel && (
        <button
          className="booking-cancel"
          disabled={isCancelling}
          onClick={() => onCancel(booking)}
          type="button"
        >
          {isCancelling ? 'Cancelling...' : `Cancel booking #${booking.id}`}
        </button>
      )}
      {isOwner && booking.status === 'confirmed' && hasStarted && (
        <p className="booking-form__help">
          Cancellation closed because this event has started.
        </p>
      )}
      {cancellationError && (
        <p className="booking-form__error" role="alert">
          {cancellationError}
        </p>
      )}
    </article>
  )
}

export default BookingCard

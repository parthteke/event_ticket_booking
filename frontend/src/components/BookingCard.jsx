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
    <article
      aria-labelledby={`booking-title-${booking.id}`}
      className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p>Booking #{booking.id}</p>
        <p className="font-semibold text-emerald-800">{formatStatus(booking.status)}</p>
      </header>
      <h2
        className="my-4 text-xl font-bold leading-snug text-slate-950"
        id={`booking-title-${booking.id}`}
      >
        {booking.event.name}
      </h2>
      <dl className="grid gap-3">
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Venue
          </dt>
          <dd className="break-words text-sm text-slate-800">{booking.event.venue}</dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Event date
          </dt>
          <dd className="text-sm text-slate-800">
            <time dateTime={booking.event.event_datetime}>
              {formattedEventDate}
            </time>
          </dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Booked on
          </dt>
          <dd className="text-sm text-slate-800">
            <time dateTime={booking.booking_date}>{formattedBookingDate}</time>
          </dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Tickets
          </dt>
          <dd className="text-sm text-slate-800">{booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'}</dd>
        </div>
        <div className="grid gap-0.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total paid
          </dt>
          <dd className="text-sm font-semibold text-slate-900">{booking.total_price}</dd>
        </div>
      </dl>
      {canCancel && (
        <button
          className="mt-5 min-h-11 w-full rounded-lg border border-red-300 bg-white px-4 py-2.5 font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:cursor-wait disabled:opacity-60 sm:w-auto"
          disabled={isCancelling}
          onClick={() => onCancel(booking)}
          type="button"
        >
          {isCancelling ? 'Cancelling...' : `Cancel booking #${booking.id}`}
        </button>
      )}
      {isOwner && booking.status === 'confirmed' && hasStarted && (
        <p className="mt-3 text-sm leading-5 text-slate-600">
          Cancellation closed because this event has started.
        </p>
      )}
      {cancellationError && (
        <p className="mt-3 text-sm leading-5 text-red-700" role="alert">
          {cancellationError}
        </p>
      )}
    </article>
  )
}

export default BookingCard

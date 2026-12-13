export function LoadingState({ message = 'Loading...' }) {
  return (
    <p className="state-message" role="status">
      {message}
    </p>
  )
}

export function ErrorState({ message }) {
  return (
    <p className="state-message state-message--error" role="alert">
      {message}
    </p>
  )
}

export function EmptyState({ title, description }) {
  return (
    <section className="empty-state">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </section>
  )
}

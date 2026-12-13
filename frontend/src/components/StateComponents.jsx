export function LoadingState({ message = 'Loading...' }) {
  return (
    <p
      aria-live="polite"
      className="my-6 rounded-xl border border-slate-200 bg-white px-4 py-5 text-center text-sm font-medium text-slate-600"
      role="status"
    >
      {message}
    </p>
  )
}

export function ErrorState({ message }) {
  return (
    <p
      className="my-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium leading-6 text-red-800"
      role="alert"
    >
      {message}
    </p>
  )
}

export function EmptyState({ title, description, headingLevel = 'h2' }) {
  const Heading = headingLevel

  return (
    <section
      aria-live="polite"
      className="my-6 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center sm:px-8"
    >
      <Heading className="text-xl font-semibold text-slate-900">{title}</Heading>
      {description && (
        <p className="mx-auto mt-2 max-w-prose text-sm leading-6 text-slate-600">
          {description}
        </p>
      )}
    </section>
  )
}

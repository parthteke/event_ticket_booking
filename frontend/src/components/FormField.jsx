export function FormField({
  id,
  label,
  helperText,
  error,
  ...inputProps
}) {
  const helperId = `${id}-help`
  const errorId = `${id}-error`
  const describedBy = [
    helperText ? helperId : null,
    error ? errorId : null,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="grid min-w-0 gap-1.5">
      <label className="text-sm font-semibold text-slate-800" htmlFor={id}>
        {label}
      </label>
      <input
        aria-describedby={describedBy || undefined}
        aria-invalid={Boolean(error)}
        className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm outline-none transition focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200 aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus-visible:ring-red-200 disabled:cursor-not-allowed disabled:bg-slate-100 sm:text-sm"
        id={id}
        {...inputProps}
      />
      {helperText && (
        <p className="text-sm leading-5 text-slate-600" id={helperId}>
          {helperText}
        </p>
      )}
      {error && (
        <p className="text-sm leading-5 text-red-700" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

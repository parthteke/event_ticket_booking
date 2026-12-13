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
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <input
        aria-describedby={describedBy || undefined}
        aria-invalid={Boolean(error)}
        id={id}
        {...inputProps}
      />
      {helperText && (
        <p className="form-field__help" id={helperId}>
          {helperText}
        </p>
      )}
      {error && (
        <p className="form-field__error" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

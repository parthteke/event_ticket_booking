export function getApiErrorMessage(error, fallback) {
  const detail = error?.response?.data?.detail

  if (typeof detail === 'string') {
    return detail
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (typeof item?.msg === 'string' ? item.msg : null))
      .filter(Boolean)
    if (messages.length > 0) {
      return messages.join(' ')
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return fallback
}

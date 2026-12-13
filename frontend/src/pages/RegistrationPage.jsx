import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import apiClient from '../api/apiClient'
import { FormField } from '../components/FormField'
import { ErrorState } from '../components/StateComponents'

const PASSWORD_ERROR =
  'Password must be at least 8 characters and contain letters and numbers.'

function isValidPassword(password) {
  return (
    Array.from(password).length >= 8 &&
    /\p{L}/u.test(password) &&
    /\p{N}/u.test(password)
  )
}

function getErrorMessage(error) {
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

  return 'Unable to create your account. Please try again.'
}

function RegistrationPage() {
  const navigate = useNavigate()
  const submissionInProgress = useRef(false)
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues((currentValues) => ({ ...currentValues, [name]: value }))
    setFieldErrors((currentErrors) => ({ ...currentErrors, [name]: '' }))
    setRequestError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submissionInProgress.current) {
      return
    }

    const name = values.name.trim()
    const email = values.email.trim()
    const nextErrors = {}

    if (!name) {
      nextErrors.name = 'Name is required.'
    }
    if (!isValidPassword(values.password)) {
      nextErrors.password = PASSWORD_ERROR
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    submissionInProgress.current = true
    setIsSubmitting(true)
    setFieldErrors({})
    setRequestError('')

    try {
      await apiClient.post('/users/register', {
        name,
        email,
        password: values.password,
      })
      navigate('/login', {
        replace: true,
        state: { registrationComplete: true },
      })
    } catch (error) {
      setRequestError(getErrorMessage(error))
    } finally {
      submissionInProgress.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <main className="registration-page">
      <section aria-labelledby="registration-heading" className="registration-card">
        <h1 id="registration-heading">Create your account</h1>
        <p className="registration-card__intro">
          Enter your details to create an account.
        </p>
        {requestError && <ErrorState message={requestError} />}
        <form
          aria-busy={isSubmitting}
          className="registration-form"
          onSubmit={handleSubmit}
        >
          <FormField
            autoComplete="name"
            error={fieldErrors.name}
            id="registration-name"
            label="Name"
            maxLength={100}
            name="name"
            onChange={handleChange}
            required
            value={values.name}
          />
          <FormField
            autoComplete="email"
            error={fieldErrors.email}
            id="registration-email"
            label="Email"
            maxLength={320}
            name="email"
            onChange={handleChange}
            required
            type="email"
            value={values.email}
          />
          <FormField
            autoComplete="new-password"
            error={fieldErrors.password}
            helperText="Use at least 8 characters, including letters and numbers."
            id="registration-password"
            label="Password"
            name="password"
            onChange={handleChange}
            required
            type="password"
            value={values.password}
          />
          <button className="registration-form__submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="registration-card__login">
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </section>
    </main>
  )
}

export default RegistrationPage

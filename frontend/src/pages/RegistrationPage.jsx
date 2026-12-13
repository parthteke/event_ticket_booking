import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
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
      setRequestError(
        getApiErrorMessage(
          error,
          'Unable to create your account. Please try again.',
        ),
      )
    } finally {
      submissionInProgress.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-[70vh] place-items-center px-4 py-10 sm:px-6">
      <section
        aria-labelledby="registration-heading"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
      >
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-blue-700">
          Join the community
        </p>
        <h1
          className="text-2xl font-bold tracking-tight text-slate-950"
          id="registration-heading"
        >
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Enter your details to create an account.
        </p>
        {requestError && <ErrorState message={requestError} />}
        <form
          aria-busy={isSubmitting}
          className="mt-6 grid gap-4"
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
          <button
            className="min-h-11 w-full rounded-lg bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link
            className="font-semibold text-blue-700 underline decoration-slate-300 underline-offset-4 hover:text-blue-900 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            to="/login"
          >
            Log in
          </Link>
        </p>
      </section>
    </main>
  )
}

export default RegistrationPage

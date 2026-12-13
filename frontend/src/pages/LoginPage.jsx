import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import apiClient from '../api/apiClient'
import { getApiErrorMessage } from '../api/getApiErrorMessage'
import { FormField } from '../components/FormField'
import { ErrorState, LoadingState } from '../components/StateComponents'
import { useAuth } from '../context/authContext'

function LoginPage() {
  const { setAuthentication } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const submissionInProgress = useRef(false)
  const [values, setValues] = useState({ email: '', password: '' })
  const [requestError, setRequestError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setValues((currentValues) => ({ ...currentValues, [name]: value }))
    setRequestError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submissionInProgress.current) {
      return
    }

    submissionInProgress.current = true
    setIsSubmitting(true)
    setRequestError('')

    try {
      const loginResponse = await apiClient.post('/api/auth/login', {
        email: values.email.trim(),
        password: values.password,
      })
      const { access_token: accessToken, token_type: tokenType } =
        loginResponse.data

      if (
        typeof accessToken !== 'string' ||
        !accessToken ||
        typeof tokenType !== 'string' ||
        !tokenType
      ) {
        throw new Error('The login response did not include a valid token.')
      }

      const userResponse = await apiClient.get('/api/auth/me', {
        headers: { Authorization: `${tokenType} ${accessToken}` },
      })
      const authenticatedUser = userResponse.data

      if (!authenticatedUser || typeof authenticatedUser.role !== 'string') {
        throw new Error('The authenticated user role could not be verified.')
      }

      setAuthentication({ user: authenticatedUser, token: accessToken })

      const requestedPath = location.state?.from?.pathname
      const destination =
        requestedPath ||
        (authenticatedUser.role === 'admin' ? '/admin' : '/account')
      navigate(destination, { replace: true })
    } catch (error) {
      setRequestError(
        getApiErrorMessage(error, 'Unable to log in. Please try again.'),
      )
    } finally {
      submissionInProgress.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-[70vh] place-items-center px-4 py-10 sm:px-6">
      <section
        aria-labelledby="login-heading"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
      >
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-blue-700">
          Welcome back
        </p>
        <h1
          className="text-2xl font-bold tracking-tight text-slate-950"
          id="login-heading"
        >
          Log in
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Enter your email and password to continue.
        </p>
        {requestError && <ErrorState message={requestError} />}
        <form
          aria-busy={isSubmitting}
          className="mt-6 grid gap-4"
          onSubmit={handleSubmit}
        >
          <FormField
            autoComplete="email"
            id="login-email"
            label="Email"
            name="email"
            onChange={handleChange}
            required
            type="email"
            value={values.email}
          />
          <FormField
            autoComplete="current-password"
            id="login-password"
            label="Password"
            name="password"
            onChange={handleChange}
            required
            type="password"
            value={values.password}
          />
          {isSubmitting && <LoadingState message="Signing in..." />}
          <button
            className="min-h-11 w-full rounded-lg bg-blue-700 px-5 py-2.5 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? 'Signing in...' : 'Log in'}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-slate-600">
          Need an account?{' '}
          <Link
            className="font-semibold text-blue-700 underline decoration-slate-300 underline-offset-4 hover:text-blue-900 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            to="/register"
          >
            Create one
          </Link>
        </p>
      </section>
    </main>
  )
}

export default LoginPage

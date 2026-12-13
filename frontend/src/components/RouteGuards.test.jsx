import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from '../context/AuthProvider'
import { AdminRoute, ProtectedRoute } from './RouteGuards'

function CurrentPath() {
  const location = useLocation()
  return <p>Current path: {location.pathname}</p>
}

function renderGuard(path, initialUser = null, isLoading = false) {
  return render(
    <AuthProvider initialUser={initialUser} initiallyLoading={isLoading}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<p>Protected content</p>} path="/private" />
          </Route>
          <Route element={<AdminRoute />}>
            <Route element={<p>Admin content</p>} path="/admin" />
          </Route>
          <Route element={<p>Home page</p>} path="/" />
          <Route element={<p>Login page</p>} path="/login" />
          <Route element={<p>Access denied</p>} path="/forbidden" />
        </Routes>
        <CurrentPath />
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('route guards', () => {
  it('redirects unauthenticated users away from protected routes', () => {
    renderGuard('/private')

    expect(screen.queryByText('Protected content')).not.toBeInTheDocument()
    expect(screen.getByText('Login page')).toBeInTheDocument()
    expect(screen.getByText('Current path: /login')).toBeInTheDocument()
  })

  it('shows a loading state while authentication is being resolved', () => {
    renderGuard('/private', null, true)

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByText('Home page')).not.toBeInTheDocument()
  })

  it('allows an authenticated user into protected routes', () => {
    renderGuard('/private', { id: 12, role: 'user' })

    expect(screen.getByText('Protected content')).toBeInTheDocument()
  })

  it('allows admin routes only when the authenticated user role is admin', () => {
    renderGuard('/admin', { id: 12, role: 'admin' })

    expect(screen.getByText('Admin content')).toBeInTheDocument()
  })

  it('denies admin routes when the backend-provided role is not admin', () => {
    renderGuard('/admin', { id: 12, role: 'user' })

    expect(screen.queryByText('Admin content')).not.toBeInTheDocument()
    expect(screen.getByText('Access denied')).toBeInTheDocument()
  })

  it('denies admin routes when no backend role is available', () => {
    renderGuard('/admin', { id: 12 })

    expect(screen.queryByText('Admin content')).not.toBeInTheDocument()
    expect(screen.getByText('Access denied')).toBeInTheDocument()
  })
})

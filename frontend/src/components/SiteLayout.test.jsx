import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AuthProvider } from '../context/AuthProvider'
import SiteLayout from './SiteLayout'

function renderSiteLayout(user) {
  return render(
    <AuthProvider
      initialToken="access-token"
      initialUser={user}
    >
      <MemoryRouter initialEntries={['/events']}>
        <Routes>
          <Route element={<SiteLayout />}>
            <Route element={<h1>Events page</h1>} path="/events" />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('SiteLayout', () => {
  it('shows authenticated user navigation but keeps admin navigation role-gated', () => {
    renderSiteLayout({ id: 8, role: 'user' })

    expect(screen.getByRole('navigation', { name: 'Primary navigation' }))
      .toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse events' }))
      .toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My bookings' }))
      .toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Manage events' }))
      .not.toBeInTheDocument()
  })

  it('provides admin navigation only for an authenticated admin', () => {
    renderSiteLayout({ id: 8, role: 'admin' })

    expect(screen.getByRole('link', { name: 'Manage events' }))
      .toHaveAttribute('href', '/admin')
    expect(screen.getByRole('link', { name: 'Skip to main content' }))
      .toHaveAttribute('href', '#main-content')
  })
})

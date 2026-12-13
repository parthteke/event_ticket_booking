import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/authContext'

function SiteLayout() {
  const { user } = useAuth()

  function navigationClass({ isActive }) {
    return [
      'rounded-md px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700',
      isActive
        ? 'bg-blue-50 text-blue-800'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
    ].join(' ')
  }

  return (
    <>
      <a
        className="sr-only z-50 rounded-md bg-white px-4 py-3 text-blue-800 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        href="#main-content"
      >
        Skip to main content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <Link
            aria-label="Event Ticket Booking home"
            className="w-fit rounded-sm text-lg font-bold tracking-tight text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
            to="/"
          >
            Event tickets
          </Link>
          {user && (
            <nav aria-label="Primary navigation" className="flex flex-wrap gap-1">
              <NavLink className={navigationClass} to="/events">
                Browse events
              </NavLink>
              <NavLink className={navigationClass} to="/bookings">
                My bookings
              </NavLink>
              {user.role === 'admin' && (
                <NavLink className={navigationClass} to="/admin">
                  Manage events
                </NavLink>
              )}
            </nav>
          )}
        </div>
      </header>
      <div id="main-content" tabIndex="-1">
        <Outlet />
      </div>
    </>
  )
}

export default SiteLayout

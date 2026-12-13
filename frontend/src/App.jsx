import {
  createBrowserRouter,
  Link,
  Navigate,
  RouterProvider,
} from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import { AdminRoute, ProtectedRoute } from './components/RouteGuards'
import SiteLayout from './components/SiteLayout'
import AdminDashboard from './pages/AdminDashboard'
import EventsDashboard from './pages/EventsDashboard'
import MyBookingsPage from './pages/MyBookingsPage'
import { EmptyState } from './components/StateComponents'
import LoginPage from './pages/LoginPage'
import RegistrationPage from './pages/RegistrationPage'

function HomePage() {
  return (
    <main className="mx-auto grid min-h-[65vh] max-w-7xl content-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16 lg:px-8">
      <section className="max-w-2xl self-center">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.12em] text-blue-700">
          Find your next great night out
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
          Event Ticket Booking System
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
          Discover upcoming events, book tickets, and keep your plans in one
          place.
        </p>
      </section>
      <nav
        aria-label="Get started"
        className="grid gap-3 self-center rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6"
      >
        <Link
          className="flex min-h-12 items-center justify-center rounded-lg bg-blue-700 px-5 py-3 text-center font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:col-span-2"
          to="/events"
        >
          Browse upcoming events
        </Link>
        <Link
          className="flex min-h-12 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-center font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          to="/register"
        >
          Create an account
        </Link>
        <Link
          className="flex min-h-12 items-center justify-center rounded-lg border border-slate-300 px-5 py-3 text-center font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          to="/login"
        >
          Log in
        </Link>
      </nav>
    </main>
  )
}

const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      {
        path: '/',
        element: <HomePage />,
      },
      {
        path: '/register',
        element: <RegistrationPage />,
      },
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            path: '/events',
            element: <EventsDashboard />,
          },
          {
            path: '/bookings',
            element: <MyBookingsPage />,
          },
          {
            path: '/account',
            element: <Navigate replace to="/bookings" />,
          },
        ],
      },
      {
        element: <AdminRoute />,
        children: [
          {
            path: '/admin',
            element: <AdminDashboard />,
          },
        ],
      },
      {
        path: '/forbidden',
        element: (
          <EmptyState
            headingLevel="h1"
            title="Access denied"
            description="Your account does not have administrator access."
          />
        ),
      },
      {
        path: '*',
        element: <EmptyState headingLevel="h1" title="Page not found" />,
      },
    ],
  },
])

function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
}

export default App

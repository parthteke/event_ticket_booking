import {
  createBrowserRouter,
  Link,
  Navigate,
  RouterProvider,
} from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import { AdminRoute, ProtectedRoute } from './components/RouteGuards'
import EventsDashboard from './pages/EventsDashboard'
import MyBookingsPage from './pages/MyBookingsPage'
import { EmptyState } from './components/StateComponents'
import LoginPage from './pages/LoginPage'
import RegistrationPage from './pages/RegistrationPage'
import './App.css'

function HomePage() {
  return (
    <main className="home-page">
      <EmptyState
        title="Event Ticket Booking System"
        description="Discover upcoming events."
      />
      <Link to="/events">Browse upcoming events</Link>
      <Link to="/register">Create an account</Link>
      <Link to="/login">Log in</Link>
    </main>
  )
}

const router = createBrowserRouter([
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
        element: (
          <EmptyState
            title="Admin area"
            description="This route is reserved for administrator features."
          />
        ),
      },
    ],
  },
  {
    path: '/forbidden',
    element: (
      <EmptyState
        title="Access denied"
        description="Your account does not have administrator access."
      />
    ),
  },
  {
    path: '*',
    element: <EmptyState title="Page not found" />,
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

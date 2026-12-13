import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import { AdminRoute, ProtectedRoute } from './components/RouteGuards'
import { EmptyState } from './components/StateComponents'
import RegistrationPage from './pages/RegistrationPage'
import './App.css'

function HomePage() {
  return (
    <main className="home-page">
      <EmptyState
        title="Event Ticket Booking System"
        description="Frontend foundation is ready."
      />
      <Link to="/register">Create an account</Link>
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
    element: (
      <EmptyState
        title="Login"
        description="Login is not implemented yet."
      />
    ),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/account',
        element: (
          <EmptyState
            title="Protected area"
            description="This route is reserved for authenticated features."
          />
        ),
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

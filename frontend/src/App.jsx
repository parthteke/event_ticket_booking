import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './context/AuthProvider'
import { AdminRoute, ProtectedRoute } from './components/RouteGuards'
import { EmptyState } from './components/StateComponents'
import './App.css'

const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <EmptyState
        title="Event Ticket Booking System"
        description="Frontend foundation is ready."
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

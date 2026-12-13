import { useCallback, useMemo, useState } from 'react'
import { AuthContext } from './authContext'

export function AuthProvider({
  children,
  initialUser = null,
  initialToken = null,
  initiallyLoading = false,
}) {
  const [user, setUser] = useState(initialUser)
  const [token, setToken] = useState(initialToken)
  const [isLoading, setIsLoading] = useState(initiallyLoading)

  const setAuthentication = useCallback(
    ({ user: authenticatedUser, token: accessToken }) => {
      setUser(authenticatedUser)
      setToken(accessToken)
      setIsLoading(false)
    },
    [],
  )

  const clearAuthentication = useCallback(() => {
    setUser(null)
    setToken(null)
    setIsLoading(false)
  }, [])

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      setAuthentication,
      clearAuthentication,
      setIsLoading,
    }),
    [user, token, isLoading, setAuthentication, clearAuthentication],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

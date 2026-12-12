import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  authApi,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '../api/client'
import type {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../types/auth'
import { AuthContext } from './authContextValue'

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [token, setToken] = useState<string | null>(() => getStoredToken())
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()))

  const logout = useCallback(() => {
    clearStoredToken()
    setToken(null)
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken()
    if (!activeToken) {
      setUser(null)
      setToken(null)
      setIsLoading(false)
      return
    }

    try {
      const profile = await authApi.me()
      setUser(profile)
      setToken(activeToken)
    } catch {
      clearStoredToken()
      setToken(null)
      setUser(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    const activeToken = getStoredToken()
    if (!activeToken) {
      return
    }

    const controller = new AbortController()

    authApi
      .me(controller.signal)
      .then((profile) => {
        setUser(profile)
        setToken(activeToken)
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }
        clearStoredToken()
        setToken(null)
        setUser(null)
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const res = await authApi.login(payload)
    if (!res.token || !res.user) {
      throw new Error('Respons login dari server tidak lengkap (token atau user kosong).')
    }
    setStoredToken(res.token)
    setToken(res.token)
    setUser(res.user)
    return res.user
  }, [])

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthResponse> => {
    const res = await authApi.register(payload)
    if (res.token && res.user) {
      setStoredToken(res.token)
      setToken(res.token)
      setUser(res.user)
    }
    return res
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: Boolean(token && user),
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

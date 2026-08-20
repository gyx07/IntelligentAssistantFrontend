import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, tokenStore } from '../lib/api'
import type { TokenResponse, User } from '../types/api'

interface LoginPayload {
  identifier: string
  password: string
}

interface RegisterPayload {
  username: string
  email: string
  email_code: string
  password: string
  real_name?: string
}

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  login: (payload: LoginPayload) => Promise<User>
  register: (payload: RegisterPayload) => Promise<User>
  logout: () => Promise<void>
  syncUser: (user: User) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => tokenStore.get()?.user ?? null)

  useEffect(() => {
    const sync = () => setUser(tokenStore.get()?.user ?? null)
    window.addEventListener('auth:changed', sync)
    return () => window.removeEventListener('auth:changed', sync)
  }, [])

  useEffect(() => {
    if (!tokenStore.get()) return
    let active = true

    // 本地令牌只负责维持登录，用户资料以服务端最新数据为准。
    void api.get<User>('/user/me').then((nextUser) => {
      if (!active) return
      const auth = tokenStore.get()
      if (auth) tokenStore.set({ ...auth, user: nextUser })
      setUser(nextUser)
    }).catch(() => undefined)

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (payload: LoginPayload) => {
    const tokens = await api.post<TokenResponse>('/user/login', payload)
    tokenStore.set(tokens)
    setUser(tokens.user)
    return tokens.user
  }, [])

  const register = useCallback(
    (payload: RegisterPayload) => api.post<User>('/user/register', payload),
    [],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/user/logout')
    } finally {
      tokenStore.clear()
      setUser(null)
    }
  }, [])

  const syncUser = useCallback((nextUser: User) => {
    const auth = tokenStore.get()
    if (auth) tokenStore.set({ ...auth, user: nextUser })
    setUser(nextUser)
  }, [])

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      syncUser,
    }),
    [login, logout, register, syncUser, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth 必须在 AuthProvider 中使用')
  return context
}

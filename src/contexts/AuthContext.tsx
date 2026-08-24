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

interface PasswordLoginPayload {
  identifier: string
  password: string
}

interface PhoneCodeLoginPayload {
  phone: string
  phone_code: string
}

interface EmailRegisterPayload {
  display_name?: string
  email: string
  email_code: string
  password: string
  real_name?: string
}

interface PhoneRegisterPayload {
  display_name?: string
  phone: string
  phone_code: string
  password: string
  real_name?: string
}

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  loginWithPassword: (payload: PasswordLoginPayload) => Promise<User>
  loginWithPhoneCode: (payload: PhoneCodeLoginPayload) => Promise<User>
  registerWithEmail: (payload: EmailRegisterPayload) => Promise<User>
  registerWithPhone: (payload: PhoneRegisterPayload) => Promise<User>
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

  const saveLogin = useCallback((tokens: TokenResponse) => {
    tokenStore.set(tokens)
    setUser(tokens.user)
    return tokens.user
  }, [])

  const loginWithPassword = useCallback(
    async (payload: PasswordLoginPayload) => saveLogin(
      await api.post<TokenResponse>('/user/login', payload),
    ),
    [saveLogin],
  )

  const loginWithPhoneCode = useCallback(
    async (payload: PhoneCodeLoginPayload) => saveLogin(
      await api.post<TokenResponse>('/user/login/phone-code', payload),
    ),
    [saveLogin],
  )

  const registerWithEmail = useCallback(
    async (payload: EmailRegisterPayload) => saveLogin(
      await api.post<TokenResponse>('/user/register', payload),
    ),
    [saveLogin],
  )

  const registerWithPhone = useCallback(
    async (payload: PhoneRegisterPayload) => saveLogin(
      await api.post<TokenResponse>('/user/register/phone', payload),
    ),
    [saveLogin],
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
      loginWithPassword,
      loginWithPhoneCode,
      registerWithEmail,
      registerWithPhone,
      logout,
      syncUser,
    }),
    [
      loginWithPassword,
      loginWithPhoneCode,
      logout,
      registerWithEmail,
      registerWithPhone,
      syncUser,
      user,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth 必须在 AuthProvider 中使用')
  return context
}

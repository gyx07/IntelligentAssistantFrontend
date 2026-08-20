import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { tokenStore } from '../lib/api'

type ThemeMode = 'light' | 'dark'
type ThemePreference = ThemeMode | 'system'

interface ThemeContextValue {
  theme: ThemePreference
  resolvedTheme: ThemeMode
  setTheme: (theme: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const THEME_STORAGE_PREFIX = 'intelligent-assistant-theme'
const GUEST_THEME_OWNER = 'guest'

interface UserThemeState {
  storageKey: string
  theme: ThemePreference
}

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

function currentThemeState(): UserThemeState {
  const userId = tokenStore.get()?.user.id ?? GUEST_THEME_OWNER
  const storageKey = `${THEME_STORAGE_PREFIX}:${userId}`
  const stored = localStorage.getItem(storageKey)

  if (isThemePreference(stored)) {
    return { storageKey, theme: stored }
  }
  return { storageKey, theme: 'system' }
}

function sameThemeState(current: UserThemeState, next: UserThemeState) {
  return current.storageKey === next.storageKey && current.theme === next.theme
}

function initialTheme(): UserThemeState {
  return currentThemeState()
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [userTheme, setUserTheme] = useState<UserThemeState>(initialTheme)
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(() => (
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  ))
  const theme = userTheme.theme
  const resolvedTheme = theme === 'system' ? systemTheme : theme

  const setTheme = useCallback((nextTheme: ThemePreference) => {
    setUserTheme((current) => ({ ...current, theme: nextTheme }))
  }, [])

  useEffect(() => {
    const syncUserTheme = () => {
      const next = currentThemeState()
      setUserTheme((current) => sameThemeState(current, next) ? current : next)
    }

    window.addEventListener('auth:changed', syncUserTheme)
    window.addEventListener('storage', syncUserTheme)
    return () => {
      window.removeEventListener('auth:changed', syncUserTheme)
      window.removeEventListener('storage', syncUserTheme)
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const syncSystemTheme = (event: MediaQueryListEvent | MediaQueryList) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }
    syncSystemTheme(media)
    media.addEventListener('change', syncSystemTheme)
    return () => media.removeEventListener('change', syncSystemTheme)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.dataset.themePreference = theme
    localStorage.setItem(userTheme.storageKey, theme)
  }, [resolvedTheme, theme, userTheme.storageKey])

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
    }),
    [resolvedTheme, setTheme, theme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export type { ThemeMode, ThemePreference }

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme 必须在 ThemeProvider 中使用')
  return context
}

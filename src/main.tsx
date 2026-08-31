import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Theme } from '@radix-ui/themes'
import { MotionConfig } from 'motion/react'
import '@radix-ui/themes/styles.css'
import './styles/index.css'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import { ThemeProvider, useTheme } from './contexts/ThemeContext'
import { ToastProvider } from './contexts/ToastContext'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

function DesignSystem({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme()
  return (
    <Theme
      appearance={resolvedTheme}
      accentColor="violet"
      grayColor="slate"
      radius="large"
      scaling="100%"
    >
      {children}
    </Theme>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <DesignSystem>
        <QueryClientProvider client={queryClient}>
          <MotionConfig
            reducedMotion="user"
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <ToastProvider>
              <AuthProvider>
                <App />
              </AuthProvider>
            </ToastProvider>
          </MotionConfig>
        </QueryClientProvider>
      </DesignSystem>
    </ThemeProvider>
  </StrictMode>,
)

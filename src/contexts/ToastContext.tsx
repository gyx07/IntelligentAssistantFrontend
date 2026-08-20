import { CheckCircle, X } from '@phosphor-icons/react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

interface ToastMessage {
  title: string
  description?: string
}

interface VisibleToast extends ToastMessage {
  id: number
}

interface ToastContextValue {
  showToast: (message: ToastMessage) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<VisibleToast | null>(null)
  const timerRef = useRef<number | null>(null)

  const dismiss = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = null
    setToast(null)
  }, [])

  const showToast = useCallback((message: ToastMessage) => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    setToast({ ...message, id: Date.now() })
    timerRef.current = window.setTimeout(() => {
      setToast(null)
      timerRef.current = null
    }, 3800)
  }, [])

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
  }, [])

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-viewport" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className="app-toast" key={toast.id} role="status">
            <CheckCircle weight="fill" />
            <div>
              <strong>{toast.title}</strong>
              {toast.description && <span>{toast.description}</span>}
            </div>
            <button type="button" onClick={dismiss} aria-label="关闭提示">
              <X />
            </button>
            <i aria-hidden="true" />
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast 必须在 ToastProvider 中使用')
  return context
}

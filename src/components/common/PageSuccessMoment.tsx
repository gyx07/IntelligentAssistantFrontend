import { Check } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './PageSuccessMoment.css'

export interface PageSuccessMomentData {
  id: number
  title: string
  description?: string
}

export function usePageSuccessMoment() {
  const sequence = useRef(0)
  const [moment, setMoment] = useState<PageSuccessMomentData | null>(null)

  const showSuccessMoment = useCallback((title: string, description?: string) => {
    sequence.current += 1
    setMoment({ id: sequence.current, title, description })
  }, [])

  const dismissSuccessMoment = useCallback(() => setMoment(null), [])

  return { moment, showSuccessMoment, dismissSuccessMoment }
}

export function PageSuccessMoment({
  moment,
  onDismiss,
  duration = 2200,
}: {
  moment: PageSuccessMomentData | null
  onDismiss: () => void
  duration?: number
}) {
  const reduceMotion = useReducedMotion()
  const dismissRef = useRef(onDismiss)

  useEffect(() => {
    dismissRef.current = onDismiss
  }, [onDismiss])

  useEffect(() => {
    if (!moment) return undefined
    const timer = window.setTimeout(() => dismissRef.current(), duration)
    return () => window.clearTimeout(timer)
  }, [duration, moment])

  if (typeof document === 'undefined') return null

  const instant = reduceMotion ? 0.01 : undefined

  return createPortal(
    <AnimatePresence>
      {moment && (
        <motion.div
          key={moment.id}
          className="page-success-moment-layer"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ?? 0.18 }}
        >
          <motion.div
            className="page-success-moment-card"
            initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: instant ?? 0.42, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="page-success-moment-emblem" aria-hidden="true">
              <motion.span
                className="page-success-moment-ring"
                initial={reduceMotion ? false : { opacity: 0.7, scale: 0.55 }}
                animate={{ opacity: 0, scale: 1.45 }}
                transition={{ duration: instant ?? 0.75, ease: 'easeOut' }}
              />
              <motion.span
                className="page-success-moment-check"
                initial={reduceMotion ? false : { rotate: -16, scale: 0.4 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{
                  duration: instant ?? 0.48,
                  delay: reduceMotion ? 0 : 0.06,
                  type: reduceMotion ? 'tween' : 'spring',
                  stiffness: 340,
                  damping: 20,
                }}
              >
                <Check weight="bold" />
              </motion.span>
            </div>

            <motion.div
              className="page-success-moment-copy"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: instant ?? 0.3, delay: reduceMotion ? 0 : 0.16 }}
            >
              <strong>{moment.title}</strong>
              {moment.description && <p>{moment.description}</p>}
            </motion.div>

            <span className="page-success-moment-progress" aria-hidden="true">
              <motion.i
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: reduceMotion ? 0.01 : duration / 1000, ease: 'linear' }}
              />
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

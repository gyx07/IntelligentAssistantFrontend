import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react'
import { useEffect } from 'react'
import { cn } from '@/lib/utils'


export function NumberTicker({
  value,
  decimalPlaces = 0,
  className,
}: {
  value: number
  decimalPlaces?: number
  className?: string
}) {
  const reduceMotion = useReducedMotion()
  const motionValue = useMotionValue(0)
  const formatter = new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  })
  const displayValue = useTransform(motionValue, (latest) => (
    formatter.format(Number(latest.toFixed(decimalPlaces)))
  ))

  useEffect(() => {
    if (reduceMotion) {
      motionValue.set(value)
      return
    }
    const controls = animate(motionValue, value, {
      duration: 0.72,
      ease: [0.16, 1, 0.3, 1],
    })
    return () => controls.stop()
  }, [motionValue, reduceMotion, value])

  return <motion.span className={cn('tabular-nums', className)}>{displayValue}</motion.span>
}

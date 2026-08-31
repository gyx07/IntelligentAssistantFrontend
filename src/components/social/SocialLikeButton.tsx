import { Heart } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import './SocialLikeButton.css'

interface SocialLikeButtonProps {
  liked: boolean
  count: number
  pending: boolean
  onClick: () => void
}

export function SocialLikeButton({ liked, count, pending, onClick }: SocialLikeButtonProps) {
  const reduceMotion = useReducedMotion()
  const previousLiked = useRef(liked)
  const [celebrationId, setCelebrationId] = useState(0)
  const label = count > 0 ? String(count) : '点赞'

  useEffect(() => {
    if (!previousLiked.current && liked) {
      setCelebrationId((value) => value + 1)
    }
    previousLiked.current = liked
  }, [liked])

  return (
    <motion.button
      type="button"
      className={`social-like-button${liked ? ' liked' : ''}`}
      disabled={pending}
      aria-pressed={liked}
      aria-label={liked ? `取消点赞，当前 ${count} 个赞` : `点赞，当前 ${count} 个赞`}
      onClick={onClick}
      whileTap={reduceMotion ? undefined : { scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 520, damping: 28 }}
    >
      <span className="social-like-visual" aria-hidden="true">
        {!reduceMotion && liked && celebrationId > 0 && (
          <motion.i
            key={celebrationId}
            className="social-like-burst"
            initial={{ opacity: 0, scale: 0.35 }}
            animate={{ opacity: [0, 0.78, 0], scale: [0.35, 1.05, 1.72] }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
        )}
        <motion.span
          animate={!reduceMotion && liked && celebrationId > 0
            ? { scale: [1, 1.42, 0.9, 1], rotate: [0, -10, 7, 0] }
            : { scale: 1, rotate: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        >
          <Heart weight={liked ? 'fill' : 'regular'} />
        </motion.span>
      </span>
      <span className="social-like-label" aria-live="polite">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={label}
            initial={reduceMotion ? false : { opacity: 0, y: 5, scale: 0.82 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -5, scale: 0.82 }}
            transition={{ duration: reduceMotion ? 0.01 : 0.18 }}
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  )
}

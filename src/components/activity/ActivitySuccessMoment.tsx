import { Check, Ticket } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'

export function ActivitySuccessMoment({
  title,
  onClose,
}: {
  title: string | null
  onClose: () => void
}) {
  return (
    <AnimatePresence>
      {title && (
        <motion.div
          className="activity-success-layer"
          role="status"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="activity-success-ticket"
            initial={{ y: 24, scale: 0.88, rotateX: -12 }}
            animate={{ y: 0, scale: 1, rotateX: 0 }}
            exit={{ y: -12, scale: 0.94, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            onClick={(event) => event.stopPropagation()}
          >
            <motion.span
              initial={{ scale: 0, rotate: -24 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.14, type: 'spring' }}
            >
              <Check weight="bold" />
            </motion.span>
            <Ticket weight="duotone" />
            <small>SEAT CONFIRMED</small>
            <h2>名额已确认</h2>
            <p>你已成功报名「{title}」</p>
            <button type="button" onClick={onClose}>返回活动广场</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

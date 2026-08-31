import {
  ArrowUpRight,
  CalendarDots,
  CheckCircle,
  ClockCountdown,
  Lightning,
  MapPin,
  Ticket,
  UsersThree,
} from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'motion/react'
import { Button } from '@radix-ui/themes'
import { ACTIVITY_PHASE_META, formatActivityDate } from '../../lib/activityFormat'
import type { Activity, ActivityReservation } from '../../types/api'

export function ActivityCard({
  activity,
  reservation,
  reserving,
  onReserve,
  onOpenDetails,
}: {
  activity: Activity
  reservation?: ActivityReservation
  reserving: boolean
  onReserve: (activity: Activity) => void
  onOpenDetails: (activity: Activity) => void
}) {
  const reduceMotion = useReducedMotion()
  const phase = ACTIVITY_PHASE_META[activity.phase]
  const registrationStatus = reservation?.status ?? activity.my_registration_status
  const remaining = reservation?.remaining_count ?? activity.remaining_count
  const occupied = Math.max(0, activity.capacity - remaining)
  const ratio = Math.min(100, Math.round((occupied / activity.capacity) * 100))
  const hasActiveRegistration = Boolean(
    registrationStatus && registrationStatus !== 'failed',
  )
  const canReserve = activity.phase === 'registering' && !hasActiveRegistration
  const isQueued = registrationStatus === 'queued'
  const isConfirmed = registrationStatus === 'confirmed'

  return (
    <motion.article
      className={`activity-card phase-${activity.phase}`}
      layout
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={reduceMotion ? undefined : { y: -3 }}
      transition={{ duration: reduceMotion ? 0 : 0.32 }}
    >
      <button
        type="button"
        className="activity-card-open"
        aria-label={`查看“${activity.title}”的完整详情`}
        onClick={() => onOpenDetails(activity)}
      />

      <div
        className={`activity-card-visual${activity.cover_url ? ' has-cover' : ''}`}
        style={activity.cover_url ? { backgroundImage: `url(${activity.cover_url})` } : undefined}
      >
        {!activity.cover_url && (
          <div className="activity-ticket-mark" aria-hidden="true">
            <span className="activity-ticket-symbol"><Ticket weight="duotone" /></span>
            <span className="activity-ticket-copy">
              <strong>活动入场凭证</strong>
              <small>限量 {activity.capacity} 席</small>
            </span>
          </div>
        )}
        <span className={`activity-phase-badge ${phase.tone}`}>
          {activity.phase === 'registering' && <i aria-hidden="true" />}
          {phase.label}
        </span>
      </div>

      <div className="activity-card-body">
        <header>
          <div>
            <h2>{activity.title}</h2>
            <p>{activity.summary}</p>
          </div>
          <div className="activity-capacity-code" aria-label={`剩余 ${remaining} 个名额`}>
            <span>{remaining}</span>
            <small>剩余名额</small>
          </div>
        </header>

        <div className="activity-time-grid">
          <div className="activity-meta-item">
            <ClockCountdown weight="duotone" />
            <span><small>报名开放</small><strong>{formatActivityDate(activity.registration_start_at)}</strong></span>
          </div>
          <div className="activity-meta-item">
            <CalendarDots weight="duotone" />
            <span><small>活动开始</small><strong>{formatActivityDate(activity.activity_start_at)}</strong></span>
          </div>
          <div className="activity-meta-item">
            <MapPin weight="duotone" />
            <span><small>活动地点</small><strong>{activity.location || '线上活动'}</strong></span>
          </div>
        </div>

        {activity.content && <p className="activity-card-content">{activity.content}</p>}

        <div className="activity-seat-rail" aria-label={`已占用 ${occupied} 个名额，共 ${activity.capacity} 个`}>
          <div><span>名额进度</span><b>已报名 {occupied} / {activity.capacity}</b></div>
          <div className="activity-seat-track">
            <motion.i
              initial={false}
              animate={{ scaleX: ratio / 100 }}
              transition={{ duration: reduceMotion ? 0 : 0.35 }}
            />
          </div>
        </div>

        <footer>
          <div className="activity-card-footer-copy">
            <span className="activity-members"><UsersThree weight="duotone" />剩余 {remaining} 个名额</span>
            <span className="activity-card-detail-cue"><ArrowUpRight />查看详情</span>
          </div>
          {isConfirmed ? (
            <span className="activity-confirmed"><CheckCircle weight="fill" />已获得名额</span>
          ) : isQueued ? (
            <Button disabled className="activity-reserve-button queued">
              <span className="activity-button-spinner" />正在确认
            </Button>
          ) : (
            <Button
              className="activity-reserve-button"
              disabled={!canReserve || reserving}
              loading={reserving}
              onClick={() => onReserve(activity)}
            >
              <Lightning weight="fill" />
              {canReserve ? '立即抢名额' : phase.label}
            </Button>
          )}
        </footer>
      </div>
    </motion.article>
  )
}

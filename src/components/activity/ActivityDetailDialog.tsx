import {
  CalendarCheck,
  CalendarDots,
  CheckCircle,
  ClockCountdown,
  Info,
  Lightning,
  MapPin,
  Ticket,
  UsersThree,
  X,
} from '@phosphor-icons/react'
import { Button, Dialog } from '@radix-ui/themes'
import { ACTIVITY_PHASE_META, formatActivityDateTime } from '../../lib/activityFormat'
import type { Activity, ActivityReservation } from '../../types/api'

export function ActivityDetailDialog({
  activity,
  reservation,
  reserving,
  onOpenChange,
  onReserve,
}: {
  activity: Activity | null
  reservation?: ActivityReservation
  reserving: boolean
  onOpenChange: (open: boolean) => void
  onReserve: (activity: Activity) => void
}) {
  if (!activity) {
    return <Dialog.Root open={false} onOpenChange={onOpenChange} />
  }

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
    <Dialog.Root open onOpenChange={onOpenChange}>
      <Dialog.Content className="activity-detail-dialog" maxWidth="860px">
        <Dialog.Close>
          <button type="button" className="activity-detail-close" aria-label="关闭活动详情">
            <X />
          </button>
        </Dialog.Close>

        <div className="activity-detail-scroll">
          <div
            className={`activity-detail-cover${activity.cover_url ? ' has-cover' : ''}`}
            style={activity.cover_url ? { backgroundImage: `url(${activity.cover_url})` } : undefined}
          >
            {!activity.cover_url && <Ticket weight="duotone" aria-hidden="true" />}
          </div>

          <div className="activity-detail-body">
            <header className="activity-detail-heading">
              <div>
                <span className={`activity-phase-badge ${phase.tone}`}>
                  {activity.phase === 'registering' && <i aria-hidden="true" />}
                  {phase.label}
                </span>
                <Dialog.Title>{activity.title}</Dialog.Title>
                <Dialog.Description>{activity.summary}</Dialog.Description>
              </div>
              <div className="activity-detail-capacity" aria-label={`剩余 ${remaining} 个名额`}>
                <strong>{remaining}</strong>
                <span>剩余名额</span>
                <small>共 {activity.capacity} 席</small>
              </div>
            </header>

            <section className="activity-detail-schedule" aria-label="活动时间与地点">
              <div>
                <ClockCountdown weight="duotone" />
                <span><small>报名开始</small><strong>{formatActivityDateTime(activity.registration_start_at)}</strong></span>
              </div>
              <div>
                <CalendarCheck weight="duotone" />
                <span><small>报名截止</small><strong>{formatActivityDateTime(activity.registration_end_at)}</strong></span>
              </div>
              <div>
                <CalendarDots weight="duotone" />
                <span><small>活动时间</small><strong>{formatActivityDateTime(activity.activity_start_at)}</strong><em>至 {formatActivityDateTime(activity.activity_end_at)}</em></span>
              </div>
              <div>
                <MapPin weight="duotone" />
                <span><small>活动地点</small><strong>{activity.location || '线上活动'}</strong></span>
              </div>
            </section>

            <section className="activity-detail-description">
              <header><Info weight="duotone" /><h3>活动说明</h3></header>
              <p>{activity.content || '主办方暂未补充更多活动说明。'}</p>
            </section>

            <section className="activity-detail-progress" aria-label={`已报名 ${occupied} 人，共 ${activity.capacity} 人`}>
              <header>
                <span><UsersThree weight="duotone" />报名进度</span>
                <strong>{occupied} / {activity.capacity}</strong>
              </header>
              <div><i style={{ transform: `scaleX(${ratio / 100})` }} /></div>
            </section>

            <footer className="activity-detail-actions">
              <div>
                <strong>{isConfirmed ? '你已获得活动名额' : isQueued ? '名额正在确认中' : canReserve ? '当前可以报名' : phase.label}</strong>
                <span>{isConfirmed ? '活动开始前请留意相关通知。' : `当前还剩 ${remaining} 个名额。`}</span>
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
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}

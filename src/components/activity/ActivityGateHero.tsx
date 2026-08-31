import {
  CalendarCheck,
  ClockCountdown,
  Lightning,
  ShieldCheck,
  Ticket,
} from '@phosphor-icons/react'
import { Button } from '@radix-ui/themes'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { sortActivitiesForDisplay } from '../../lib/activityCatalog'
import { countdownText, formatActivityDate } from '../../lib/activityFormat'
import type { Activity } from '../../types/api'

type GateMode = 'registering' | 'upcoming' | 'idle'

interface ActivityGateHeroProps {
  activities: Activity[]
  isAdmin: boolean
  isLoading: boolean
  isError: boolean
  now: number
  onBrowse: (behavior: ScrollBehavior) => void
  onManage: () => void
}

interface GateSelection {
  mode: GateMode
  activity: Activity | null
}

function earliestBy(
  activities: Activity[],
  phase: Activity['phase'],
  dateOf: (activity: Activity) => string,
) {
  return activities
    .filter((activity) => activity.phase === phase)
    .sort((left, right) => (
      new Date(dateOf(left)).getTime() - new Date(dateOf(right)).getTime()
    ))[0]
}

function selectGateActivity(activities: Activity[]): GateSelection {
  const registering = earliestBy(
    activities,
    'registering',
    (activity) => activity.registration_end_at,
  )
  if (registering) return { mode: 'registering', activity: registering }

  const upcoming = earliestBy(
    activities,
    'upcoming',
    (activity) => activity.registration_start_at,
  )
  if (upcoming) return { mode: 'upcoming', activity: upcoming }

  return { mode: 'idle', activity: null }
}

function selectCarouselActivities(activities: Activity[], focusedActivityId?: string) {
  const ordered = sortActivitiesForDisplay(
    activities.filter((activity) => Boolean(activity.cover_url)),
  )
  const focusedIndex = ordered.findIndex((activity) => activity.id === focusedActivityId)
  if (focusedIndex > 0) {
    const [focused] = ordered.splice(focusedIndex, 1)
    ordered.unshift(focused)
  }

  const seenUrls = new Set<string>()
  return ordered.filter((activity) => {
    const url = activity.cover_url as string
    if (seenUrls.has(url)) return false
    seenUrls.add(url)
    return true
  }).slice(0, 6)
}

function ActivityGateSignal({
  selection,
  isLoading,
  isError,
  now,
  reduceMotion,
}: {
  selection: GateSelection
  isLoading: boolean
  isError: boolean
  now: number
  reduceMotion: boolean | null
}) {
  if (isLoading || isError || selection.mode === 'idle' || !selection.activity) {
    const title = isLoading
      ? '正在同步活动信息'
      : isError
        ? '活动信息暂时无法同步'
        : '敬请期待下一场精彩活动'
    const description = isLoading
      ? '马上为你更新最新的报名安排。'
      : isError
        ? '可以稍后重试，活动发布后会在这里及时展示。'
        : '新活动发布后，这里会第一时间显示报名时间。'

    return (
      <div className="activity-gate-empty">
        <span><CalendarCheck weight="duotone" /></span>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>
    )
  }

  const activity = selection.activity
  const isRegistering = selection.mode === 'registering'
  const targetTime = isRegistering
    ? activity.registration_end_at
    : activity.registration_start_at

  return (
    <>
      <header>
        <span>
          <ClockCountdown weight="duotone" />
          {isRegistering ? '距报名截止' : '距报名开放'}
        </span>
        <b className={isRegistering ? 'live' : 'upcoming'}>
          {isRegistering ? '报名中' : '即将开放'}
        </b>
      </header>
      <strong>{countdownText(targetTime, now)}</strong>
      <div className="activity-gate-event">
        <h2>{activity.title}</h2>
        <p>{isRegistering ? '火热报名中' : '即将开放报名'}</p>
      </div>
      <div className="activity-gate-deadline">
        <span>{isRegistering ? '报名截止' : '开放时间'}</span>
        <b>{formatActivityDate(targetTime)}</b>
      </div>
      <div className="activity-gate-lanes" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, index) => (
          <motion.i
            key={index}
            animate={isRegistering && !reduceMotion ? { opacity: [0.2, 1, 0.2] } : undefined}
            transition={{ duration: 1.8, delay: index * 0.04, repeat: Infinity }}
          />
        ))}
      </div>
      <footer>
        <span><Ticket />剩余 {activity.remaining_count} 个名额</span>
        <span>总席位 {activity.capacity}</span>
      </footer>
    </>
  )
}

export function ActivityGateHero({
  activities,
  isAdmin,
  isLoading,
  isError,
  now,
  onBrowse,
  onManage,
}: ActivityGateHeroProps) {
  const reduceMotion = useReducedMotion()
  const selection = useMemo(() => selectGateActivity(activities), [activities])
  const carouselActivities = useMemo(
    () => selectCarouselActivities(activities, selection.activity?.id),
    [activities, selection.activity?.id],
  )
  const carouselKey = carouselActivities
    .map((activity) => `${activity.id}:${activity.cover_url}`)
    .join('|')
  const [backdropIndex, setBackdropIndex] = useState(0)

  useEffect(() => {
    setBackdropIndex(0)
  }, [carouselKey])

  useEffect(() => {
    if (reduceMotion || carouselActivities.length < 2) return undefined

    const timer = window.setInterval(() => {
      setBackdropIndex((current) => (current + 1) % carouselActivities.length)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [backdropIndex, carouselActivities.length, carouselKey, reduceMotion])

  const activeIndex = carouselActivities.length > 0
    ? backdropIndex % carouselActivities.length
    : 0
  const activeCarouselActivity = carouselActivities[activeIndex]

  return (
    <section className="activity-gate-hero">
      {activeCarouselActivity?.cover_url && (
        <div className="activity-gate-backdrop" aria-hidden="true">
          <AnimatePresence initial={false} mode="sync">
            <motion.div
              key={activeCarouselActivity.id}
              className="activity-gate-backdrop-frame"
              initial={reduceMotion ? false : { opacity: 0, scale: 1.045 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 1.01 }}
              transition={{ duration: reduceMotion ? 0 : 1.15, ease: [0.16, 1, 0.3, 1] }}
            >
              <img
                className="activity-gate-backdrop-image"
                src={activeCarouselActivity.cover_url}
                alt=""
                decoding="async"
                draggable={false}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      <div className="activity-gate-copy">
        <span className="activity-gate-kicker">活动广场</span>
        <h1>近期活动<br />与报名安排</h1>
        <p>查看活动开放时间、剩余名额和详细说明，报名开始后即可参与。</p>
        <div className="activity-gate-actions">
          <Button size="3" onClick={() => onBrowse(reduceMotion ? 'auto' : 'smooth')}>
            <Lightning weight="fill" />浏览活动
          </Button>
          {isAdmin && (
            <Button size="3" variant="soft" color="gray" onClick={onManage}>
              <ShieldCheck />管理活动
            </Button>
          )}
        </div>
      </div>

      <motion.div
        className="activity-gate-signal"
        initial={reduceMotion ? false : { opacity: 0, x: 18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.5 }}
      >
        <ActivityGateSignal
          selection={selection}
          isLoading={isLoading}
          isError={isError}
          now={now}
          reduceMotion={reduceMotion}
        />
      </motion.div>

      {carouselActivities.length > 1 && (
        <nav className="activity-gate-carousel" aria-label="活动封面轮播">
          {carouselActivities.map((activity, index) => (
            <button
              type="button"
              className={index === activeIndex ? 'active' : ''}
              aria-label={`展示“${activity.title}”的活动封面`}
              aria-current={index === activeIndex ? 'true' : undefined}
              key={activity.id}
              onClick={() => setBackdropIndex(index)}
            >
              <i aria-hidden="true" />
            </button>
          ))}
        </nav>
      )}
    </section>
  )
}

import {
  ArrowClockwise,
  Sparkle,
  Ticket,
} from '@phosphor-icons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActivityCard } from '../../components/activity/ActivityCard'
import { ActivityDetailDialog } from '../../components/activity/ActivityDetailDialog'
import { ActivityGateHero } from '../../components/activity/ActivityGateHero'
import { ActivitySuccessMoment } from '../../components/activity/ActivitySuccessMoment'
import { EmptyState, InlineError, ListSkeleton } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { activityApi } from '../../lib/activityApi'
import { groupActivitiesForDisplay } from '../../lib/activityCatalog'
import { ApiError } from '../../lib/api'
import type { Activity, ActivityReservation } from '../../types/api'

type ActivityFilter = 'all' | 'registering' | 'upcoming' | 'mine'

const FILTERS: Array<{ value: ActivityFilter; label: string }> = [
  { value: 'all', label: '全部活动' },
  { value: 'registering', label: '正在报名' },
  { value: 'upcoming', label: '即将开放' },
  { value: 'mine', label: '我的活动' },
]

function belongsToCurrentUser(
  activity: Activity,
  reservations: Record<string, ActivityReservation>,
) {
  const localStatus = reservations[activity.id]?.status
  return localStatus === 'queued'
    || localStatus === 'confirmed'
    || Boolean(activity.my_registration_status)
}

export function ActivityPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const mounted = useRef(true)
  const [filter, setFilter] = useState<ActivityFilter>('all')
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const [reservations, setReservations] = useState<Record<string, ActivityReservation>>({})
  const [successTitle, setSuccessTitle] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin'

  useEffect(() => {
    mounted.current = true
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      mounted.current = false
      window.clearInterval(timer)
    }
  }, [])

  const activities = useQuery({
    queryKey: ['activities', 'public'],
    queryFn: () => activityApi.list(1, 50),
    refetchInterval: 15_000,
  })

  const items = activities.data?.items ?? []
  const filtered = useMemo(() => items.filter((item) => {
    if (filter === 'all') return true
    if (filter === 'mine') {
      return belongsToCurrentUser(item, reservations)
    }
    return item.phase === filter
  }), [filter, items, reservations])
  const activityGroups = useMemo(
    () => groupActivitiesForDisplay(filtered),
    [filtered],
  )
  const selectedActivity = selectedActivityId
    ? items.find((item) => item.id === selectedActivityId) ?? null
    : null

  async function pollReservation(initial: ActivityReservation, title: string) {
    let current = initial
    for (let attempt = 0; attempt < 60 && current.status === 'queued'; attempt += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 750))
      try {
        current = await activityApi.reservationResult(current.activity_id, current.request_id)
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) continue
        if (mounted.current) {
          setActionError(error instanceof ApiError ? error.message : '报名结果暂时无法读取。')
        }
        return
      }
      if (!mounted.current) return
      setReservations((value) => ({ ...value, [current.activity_id]: current }))
    }
    if (!mounted.current) return
    if (current.status === 'confirmed') {
      setSuccessTitle(title)
      await queryClient.invalidateQueries({ queryKey: ['activities'] })
    } else if (current.status === 'failed') {
      setActionError(current.message)
      await queryClient.invalidateQueries({ queryKey: ['activities', 'public'] })
    }
  }

  const reserve = useMutation({
    mutationFn: (activity: Activity) => activityApi.reserve(activity.id),
    onMutate: () => setActionError(''),
    onSuccess: (result, activity) => {
      setReservations((value) => ({ ...value, [activity.id]: result }))
      if (result.status === 'confirmed') {
        setSuccessTitle(activity.title)
        void queryClient.invalidateQueries({ queryKey: ['activities'] })
        return
      }
      void pollReservation(result, activity.title)
    },
    onError: (error) => setActionError(
      error instanceof ApiError ? error.message : '抢名额没有完成，请稍后重试。',
    ),
  })

  return (
    <div className="page-container activity-page">
      <ActivityGateHero
        activities={items}
        isAdmin={isAdmin}
        isLoading={activities.isLoading}
        isError={activities.isError && !activities.data}
        now={now}
        onBrowse={(behavior) => document.querySelector('.activity-board')?.scrollIntoView({ behavior })}
        onManage={() => navigate('/admin/activities')}
      />

      <section className="activity-board" aria-labelledby="activity-board-title">
        <header className="activity-board-header">
          <div>
            <span><Sparkle weight="fill" /></span>
            <div><h2 id="activity-board-title">活动信号</h2><p>报名状态会自动刷新，无需反复点击。</p></div>
          </div>
          <button type="button" onClick={() => void activities.refetch()} disabled={activities.isFetching}>
            <ArrowClockwise className={activities.isFetching ? 'is-spinning' : ''} />刷新
          </button>
        </header>

        <div className="activity-filter-tabs" role="tablist" aria-label="活动筛选">
          {FILTERS.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={filter === item.value}
              className={filter === item.value ? 'active' : ''}
              key={item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
              <span>{item.value === 'all'
                ? items.length
                : item.value === 'mine'
                  ? items.filter((activity) => belongsToCurrentUser(activity, reservations)).length
                  : items.filter((activity) => activity.phase === item.value).length}</span>
            </button>
          ))}
        </div>

        {actionError && <InlineError message={actionError} />}
        {activities.isLoading ? (
          <div className="activity-loading"><ListSkeleton rows={5} /></div>
        ) : activities.isError ? (
          <InlineError message={activities.error instanceof ApiError ? activities.error.message : '活动暂时无法加载。'} />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Ticket weight="duotone" />}
            title={filter === 'mine' ? '还没有获得活动名额' : '这个分组暂时没有活动'}
            description={filter === 'mine' ? '报名开放后，可以在这里查看自己的活动。' : '切换分组或稍后再来看看。'}
            action={{ label: '查看全部活动', onClick: () => setFilter('all') }}
          />
        ) : (
          <div className="activity-groups">
            {activityGroups.map((group) => (
              <section
                className={`activity-group group-${group.key}`}
                key={group.key}
                aria-labelledby={`activity-group-${group.key}`}
              >
                <header className="activity-group-header">
                  <div>
                    <h3 id={`activity-group-${group.key}`}>{group.title}</h3>
                    <p>{group.description}</p>
                  </div>
                  <span>{group.items.length} 场</span>
                </header>
                <div className="activity-grid">
                  {group.items.map((activity) => (
                    <ActivityCard
                      key={activity.id}
                      activity={activity}
                      reservation={reservations[activity.id]}
                      reserving={reserve.isPending && reserve.variables?.id === activity.id}
                      onReserve={(target) => reserve.mutate(target)}
                      onOpenDetails={(target) => setSelectedActivityId(target.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>

      <ActivityDetailDialog
        activity={selectedActivity}
        reservation={selectedActivity ? reservations[selectedActivity.id] : undefined}
        reserving={Boolean(
          selectedActivity
          && reserve.isPending
          && reserve.variables?.id === selectedActivity.id
        )}
        onOpenChange={(open) => { if (!open) setSelectedActivityId(null) }}
        onReserve={(target) => reserve.mutate(target)}
      />

      <ActivitySuccessMoment title={successTitle} onClose={() => setSuccessTitle(null)} />
    </div>
  )
}

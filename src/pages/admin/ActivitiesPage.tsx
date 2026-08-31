import {
  CalendarDots,
  Eye,
  Lightning,
  NotePencil,
  Plus,
  Prohibit,
  Ticket,
  Trash,
  UsersThree,
} from '@phosphor-icons/react'
import { Button, Dialog } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { ActivityFormDialog } from '../../components/activity/ActivityFormDialog'
import { ConfirmActionDialog } from '../../components/common/ConfirmActionDialog'
import { PageHeader } from '../../components/common/PageHeader'
import { PageSuccessMoment, usePageSuccessMoment } from '../../components/common/PageSuccessMoment'
import { EmptyState, InlineError, ListSkeleton } from '../../components/common/States'
import { activityApi } from '../../lib/activityApi'
import { ACTIVITY_PHASE_META, formatActivityDate } from '../../lib/activityFormat'
import { ApiError } from '../../lib/api'
import type { Activity, ActivityStatus, CreateActivityPayload } from '../../types/api'

type AdminAction = { kind: 'publish' | 'cancel' | 'delete'; activity: Activity }

const STATUS_FILTERS: Array<{ value: 'all' | ActivityStatus; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'draft', label: '草稿' },
  { value: 'published', label: '已发布' },
  { value: 'cancelled', label: '已取消' },
]

export function ActivitiesPage() {
  const queryClient = useQueryClient()
  const { moment, showSuccessMoment, dismissSuccessMoment } = usePageSuccessMoment()
  const [statusFilter, setStatusFilter] = useState<'all' | ActivityStatus>('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Activity | null>(null)
  const [formError, setFormError] = useState('')
  const [action, setAction] = useState<AdminAction | null>(null)
  const [actionError, setActionError] = useState('')
  const [registrationActivity, setRegistrationActivity] = useState<Activity | null>(null)
  const actionInFlight = useRef(false)

  const activities = useQuery({
    queryKey: ['activities', 'admin', statusFilter],
    queryFn: () => activityApi.adminList(1, 100, statusFilter === 'all' ? undefined : statusFilter),
  })

  const registrations = useQuery({
    queryKey: ['activities', 'registrations', registrationActivity?.id],
    queryFn: () => activityApi.registrations(registrationActivity!.id),
    enabled: Boolean(registrationActivity),
  })

  const saveActivity = useMutation({
    mutationFn: (payload: CreateActivityPayload) => editing
      ? activityApi.update(editing.id, payload)
      : activityApi.create(payload),
    onSuccess: async (saved) => {
      setFormOpen(false)
      setEditing(null)
      setFormError('')
      showSuccessMoment(editing ? '活动草稿已更新' : '活动草稿已创建', saved.title)
      await queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onError: (error) => setFormError(error instanceof ApiError ? error.message : '活动没有保存成功。'),
  })

  const runAction = useMutation({
    mutationFn: async ({ kind, activity }: AdminAction) => {
      if (kind === 'publish') await activityApi.publish(activity.id)
      else if (kind === 'cancel') await activityApi.cancel(activity.id)
      else await activityApi.deleteDraft(activity.id)
    },
    onSuccess: async (_, completed) => {
      setAction(null)
      setActionError('')
      showSuccessMoment(
        completed.kind === 'publish' ? '活动已发布' : completed.kind === 'cancel' ? '活动已取消' : '草稿已删除',
        completed.activity.title,
      )
      await queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onError: async (error) => {
      setActionError(error instanceof ApiError ? error.message : '操作没有完成。')
      await queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onSettled: () => {
      actionInFlight.current = false
    },
  })

  function openCreate() {
    setEditing(null)
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(activity: Activity) {
    setEditing(activity)
    setFormError('')
    setFormOpen(true)
  }

  function confirmAction() {
    if (!action || actionInFlight.current) return
    actionInFlight.current = true
    runAction.mutate(action)
  }

  const items = activities.data?.items ?? []

  return (
    <div className="page-container admin-activities-page">
      <PageHeader
        eyebrow="CAPACITY CONTROL"
        title="活动管理"
        description="创建活动、配置报名时间闸门，并观察 Kafka 异步确认后的最终报名人数。"
        action={<Button size="3" onClick={openCreate}><Plus />创建活动</Button>}
      />

      <section className="admin-activity-console">
        <header>
          <div><span><Ticket weight="duotone" /></span><div><h2>活动控制台</h2><p>发布后时间和容量会冻结，避免 Redis 库存与数据库配置漂移。</p></div></div>
          <div className="admin-activity-filters">
            {STATUS_FILTERS.map((item) => (
              <button type="button" className={statusFilter === item.value ? 'active' : ''} key={item.value} onClick={() => setStatusFilter(item.value)}>{item.label}</button>
            ))}
          </div>
        </header>

        {activities.isLoading ? <ListSkeleton rows={6} /> : activities.isError ? (
          <InlineError message={activities.error instanceof ApiError ? activities.error.message : '活动列表加载失败。'} />
        ) : items.length === 0 ? (
          <EmptyState icon={<CalendarDots weight="duotone" />} title="还没有活动" description="创建第一场草稿，配置名额和报名时间。" action={{ label: '创建活动', onClick: openCreate }} />
        ) : (
          <div className="admin-activity-list">
            {items.map((activity) => {
              const phase = ACTIVITY_PHASE_META[activity.phase]
              return (
                <article key={activity.id}>
                  <div className="admin-activity-index"><span>{activity.status === 'draft' ? 'DRAFT' : 'LIVE'}</span><b>{String(activity.remaining_count).padStart(2, '0')}</b><small>LEFT</small></div>
                  <div className="admin-activity-copy">
                    <header><h3>{activity.title}</h3><span className={`activity-phase-badge ${phase.tone}`}>{phase.label}</span></header>
                    <p>{activity.summary}</p>
                    <div><span><CalendarDots />{formatActivityDate(activity.activity_start_at)}</span><span><UsersThree />{activity.registered_count} / {activity.capacity} 已确认</span></div>
                  </div>
                  <div className="admin-activity-actions">
                    <Button size="1" variant="soft" color="gray" onClick={() => setRegistrationActivity(activity)}><Eye />报名</Button>
                    {activity.status === 'draft' && <Button size="1" variant="soft" color="gray" onClick={() => openEdit(activity)}><NotePencil />编辑</Button>}
                    {activity.status === 'draft' && <Button size="1" onClick={() => setAction({ kind: 'publish', activity })}><Lightning />发布</Button>}
                    {activity.status === 'published' && <Button size="1" variant="soft" color="red" onClick={() => setAction({ kind: 'cancel', activity })}><Prohibit />取消</Button>}
                    {activity.status === 'draft' && <Button size="1" variant="ghost" color="red" onClick={() => setAction({ kind: 'delete', activity })}><Trash /></Button>}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <ActivityFormDialog
        open={formOpen}
        activity={editing}
        saving={saveActivity.isPending}
        error={formError}
        onOpenChange={(open) => { setFormOpen(open); if (!open) setEditing(null) }}
        onSave={(payload) => saveActivity.mutateAsync(payload).then(() => undefined)}
      />

      <ConfirmActionDialog
        open={Boolean(action)}
        title={action?.kind === 'publish' ? '确认发布这场活动？' : action?.kind === 'cancel' ? '确认取消这场活动？' : '确认删除这条草稿？'}
        description={action?.kind === 'publish'
          ? '发布后报名时间和总名额将冻结，系统会初始化 Redis 库存。'
          : action?.kind === 'cancel'
            ? '取消后不能恢复，已确认的报名会同步标记为已取消。'
            : '草稿删除后无法恢复。'}
        confirmLabel={action?.kind === 'publish' ? '确认发布' : action?.kind === 'cancel' ? '确认取消' : '确认删除'}
        destructive={action?.kind !== 'publish'}
        loading={runAction.isPending}
        onOpenChange={(open) => { if (!open) { setAction(null); setActionError('') } }}
        onConfirm={confirmAction}
      >
        {actionError && <InlineError message={actionError} />}
      </ConfirmActionDialog>

      <Dialog.Root open={Boolean(registrationActivity)} onOpenChange={(open) => { if (!open) setRegistrationActivity(null) }}>
        <Dialog.Content className="activity-registration-dialog" maxWidth="680px">
          <Dialog.Title>{registrationActivity?.title} · 报名名单</Dialog.Title>
          <Dialog.Description>这里只展示已经由 Kafka Consumer 写入 PostgreSQL 的最终结果。</Dialog.Description>
          {registrations.isLoading ? <ListSkeleton rows={5} /> : registrations.isError ? <InlineError message="报名名单加载失败。" /> : (
            <div className="activity-registration-list">
              {registrations.data?.items.length ? registrations.data.items.map((item, index) => (
                <div key={item.id}><span>{String(index + 1).padStart(2, '0')}</span><div><strong>用户 {item.user_id}</strong><small>{formatActivityDate(item.confirmed_at)}</small></div><b>{item.status === 'confirmed' ? '已确认' : '已取消'}</b></div>
              )) : <p>目前还没有最终报名记录。</p>}
            </div>
          )}
          <div className="dialog-actions"><Dialog.Close><Button variant="soft" color="gray">关闭</Button></Dialog.Close></div>
        </Dialog.Content>
      </Dialog.Root>

      <PageSuccessMoment moment={moment} onDismiss={dismissSuccessMoment} />
    </div>
  )
}

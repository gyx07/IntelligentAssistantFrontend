import { CalendarDots, MapPin, Ticket, X } from '@phosphor-icons/react'
import { Button, Dialog } from '@radix-ui/themes'
import { useEffect, useState, type FormEvent } from 'react'
import { toDateTimeLocal } from '../../lib/activityFormat'
import type { Activity, CreateActivityPayload } from '../../types/api'
import { InlineError } from '../common/States'
import { ActivityCoverPicker } from './ActivityCoverPicker'

type ActivityForm = {
  title: string
  summary: string
  content: string
  coverAssetId: string | null
  location: string
  capacity: string
  registrationStartAt: string
  registrationEndAt: string
  activityStartAt: string
  activityEndAt: string
}

function emptyForm(): ActivityForm {
  const now = Date.now()
  const local = (offset: number) => toDateTimeLocal(new Date(now + offset).toISOString())
  return {
    title: '',
    summary: '',
    content: '',
    coverAssetId: null,
    location: '',
    capacity: '50',
    registrationStartAt: local(60 * 60_000),
    registrationEndAt: local(2 * 60 * 60_000),
    activityStartAt: local(24 * 60 * 60_000),
    activityEndAt: local(26 * 60 * 60_000),
  }
}

function formFromActivity(activity: Activity): ActivityForm {
  return {
    title: activity.title,
    summary: activity.summary,
    content: activity.content || '',
    coverAssetId: activity.cover_asset_id,
    location: activity.location || '',
    capacity: String(activity.capacity),
    registrationStartAt: toDateTimeLocal(activity.registration_start_at),
    registrationEndAt: toDateTimeLocal(activity.registration_end_at),
    activityStartAt: toDateTimeLocal(activity.activity_start_at),
    activityEndAt: toDateTimeLocal(activity.activity_end_at),
  }
}

export function ActivityFormDialog({
  open,
  activity,
  saving,
  error,
  onOpenChange,
  onSave,
}: {
  open: boolean
  activity: Activity | null
  saving: boolean
  error: string
  onOpenChange: (open: boolean) => void
  onSave: (payload: CreateActivityPayload) => Promise<void>
}) {
  const [form, setForm] = useState<ActivityForm>(emptyForm)

  useEffect(() => {
    if (open) setForm(activity ? formFromActivity(activity) : emptyForm())
  }, [activity, open])

  function update<K extends keyof ActivityForm>(key: K, value: ActivityForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    try {
      await onSave({
        title: form.title.trim(),
        summary: form.summary.trim(),
        content: form.content.trim() || null,
        cover_asset_id: form.coverAssetId,
        location: form.location.trim() || null,
        capacity: Number(form.capacity),
        registration_start_at: new Date(form.registrationStartAt).toISOString(),
        registration_end_at: new Date(form.registrationEndAt).toISOString(),
        activity_start_at: new Date(form.activityStartAt).toISOString(),
        activity_end_at: new Date(form.activityEndAt).toISOString(),
      })
    } catch {
      // Mutation 的 onError 会把可操作的错误信息显示在当前对话框内。
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(value) => { if (!saving) onOpenChange(value) }}>
      <Dialog.Content className="activity-form-dialog" maxWidth="820px">
        <header className="activity-form-heading">
          <span><Ticket weight="duotone" /></span>
          <div>
            <Dialog.Title>{activity ? '编辑活动草稿' : '创建活动'}</Dialog.Title>
            <Dialog.Description>先配置报名闸门和席位，确认无误后再单独发布。</Dialog.Description>
          </div>
          <Dialog.Close><button type="button" aria-label="关闭"><X /></button></Dialog.Close>
        </header>

        <form className="activity-form" onSubmit={(event) => void submit(event)}>
          <div className="activity-form-grid">
            <label className="field-block wide">
              <span>活动标题</span>
              <input required maxLength={120} value={form.title} onChange={(event) => update('title', event.target.value)} />
            </label>
            <label className="field-block capacity">
              <span>活动人数</span>
              <input required min={1} type="number" value={form.capacity} onChange={(event) => update('capacity', event.target.value)} />
            </label>
            <label className="field-block full">
              <span>活动摘要</span>
              <input required maxLength={500} value={form.summary} onChange={(event) => update('summary', event.target.value)} />
            </label>
            <label className="field-block full">
              <span><MapPin />活动地点 <small>可选</small></span>
              <input maxLength={200} placeholder="例如：线上 / A3 会议室" value={form.location} onChange={(event) => update('location', event.target.value)} />
            </label>
            <ActivityCoverPicker
              active={open}
              value={form.coverAssetId}
              fallbackUrl={activity?.cover_asset_id ? null : activity?.cover_url ?? null}
              onChange={(assetId) => update('coverAssetId', assetId)}
            />
            <label className="field-block full">
              <span>活动详情 <small>可选</small></span>
              <textarea rows={4} value={form.content} onChange={(event) => update('content', event.target.value)} />
            </label>
          </div>

          <section className="activity-time-form">
            <header><CalendarDots weight="duotone" /><div><strong>时间闸门</strong><small>报名结束时间不能晚于活动开始时间</small></div></header>
            <div>
              <label className="field-block"><span>报名开始</span><input required type="datetime-local" value={form.registrationStartAt} onChange={(event) => update('registrationStartAt', event.target.value)} /></label>
              <label className="field-block"><span>报名结束</span><input required type="datetime-local" value={form.registrationEndAt} onChange={(event) => update('registrationEndAt', event.target.value)} /></label>
              <label className="field-block"><span>活动开始</span><input required type="datetime-local" value={form.activityStartAt} onChange={(event) => update('activityStartAt', event.target.value)} /></label>
              <label className="field-block"><span>活动结束</span><input required type="datetime-local" value={form.activityEndAt} onChange={(event) => update('activityEndAt', event.target.value)} /></label>
            </div>
          </section>

          {error && <InlineError message={error} />}
          <div className="dialog-actions">
            <Button type="button" variant="soft" color="gray" disabled={saving} onClick={() => onOpenChange(false)}>返回检查</Button>
            <Button type="submit" loading={saving}>{activity ? '保存草稿' : '创建草稿'}</Button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  )
}

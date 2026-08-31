import type { ActivityPhase } from '../types/api'

export const ACTIVITY_PHASE_META: Record<
  ActivityPhase,
  { label: string; tone: string }
> = {
  draft: { label: '草稿', tone: 'muted' },
  upcoming: { label: '即将开放', tone: 'blue' },
  registering: { label: '正在报名', tone: 'live' },
  sold_out: { label: '名额已满', tone: 'warning' },
  registration_closed: { label: '报名结束', tone: 'muted' },
  in_progress: { label: '活动进行中', tone: 'green' },
  ended: { label: '已结束', tone: 'muted' },
  cancelled: { label: '已取消', tone: 'danger' },
}

export function formatActivityDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function formatActivityDateTime(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function countdownText(target: string, now: number) {
  const difference = Math.max(0, new Date(target).getTime() - now)
  const totalSeconds = Math.floor(difference / 1000)
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const seconds = totalSeconds % 60
  if (days > 0) return `${days}天 ${String(hours).padStart(2, '0')}时`
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, '0'))
    .join(':')
}

export function toDateTimeLocal(value: string) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

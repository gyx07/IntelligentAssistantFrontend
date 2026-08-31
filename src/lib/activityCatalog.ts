import type { Activity, ActivityPhase } from '../types/api'

export type ActivityDisplayGroupKey = 'discover' | 'live' | 'history'

export interface ActivityDisplayGroup {
  key: ActivityDisplayGroupKey
  title: string
  description: string
  items: Activity[]
}

const GROUP_META: Array<Omit<ActivityDisplayGroup, 'items'>> = [
  {
    key: 'discover',
    title: '最新活动',
    description: '正在报名、即将开放和等待开始的活动',
  },
  {
    key: 'live',
    title: '进行中的活动',
    description: '活动已经开始，可以查看活动详情',
  },
  {
    key: 'history',
    title: '往期活动',
    description: '已经结束或取消的活动记录',
  },
]

const PHASE_GROUP: Record<ActivityPhase, ActivityDisplayGroupKey> = {
  draft: 'discover',
  upcoming: 'discover',
  registering: 'discover',
  sold_out: 'discover',
  registration_closed: 'discover',
  in_progress: 'live',
  ended: 'history',
  cancelled: 'history',
}

const GROUP_RANK: Record<ActivityDisplayGroupKey, number> = {
  discover: 0,
  live: 1,
  history: 2,
}

export function sortActivitiesForDisplay(activities: Activity[]) {
  return [...activities].sort((left, right) => {
    const groupDifference = GROUP_RANK[PHASE_GROUP[left.phase]]
      - GROUP_RANK[PHASE_GROUP[right.phase]]
    if (groupDifference !== 0) return groupDifference

    const createdDifference = new Date(right.created_at).getTime()
      - new Date(left.created_at).getTime()
    if (createdDifference !== 0) return createdDifference
    return right.id.localeCompare(left.id)
  })
}

export function groupActivitiesForDisplay(activities: Activity[]) {
  const sorted = sortActivitiesForDisplay(activities)
  return GROUP_META.map((meta) => ({
    ...meta,
    items: sorted.filter((activity) => PHASE_GROUP[activity.phase] === meta.key),
  })).filter((group) => group.items.length > 0)
}

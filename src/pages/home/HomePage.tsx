import {
  ArrowRight,
  ArrowClockwise,
  BookOpenText,
  CalendarBlank,
  ChatCircleDots,
  CheckCircle,
  ClipboardText,
  Clock,
  Cloud,
  CloudRain,
  Database,
  FilePlus,
  Key,
  Lightning,
  MapPin,
  ShieldCheck,
  Snowflake,
  Sun,
  UsersThree,
  WarningCircle,
} from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { api, ApiError } from '../../lib/api'
import type {
  FeishuOverview,
  FeishuRequirement,
  HomeWeather,
  KnowledgeOverview,
  UserListResponse,
} from '../../types/api'

const requirementStatusCopy = {
  not_started: '待开始',
  in_progress: '进行中',
  blocked: '已阻塞',
  completed: '已完成',
  cancelled: '已取消',
} as const

function greetingFor(date: Date) {
  const hour = date.getHours()
  if (hour < 6) return '夜深了'
  if (hour < 9) return '早上好'
  if (hour < 12) return '上午好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

function localDateValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function queryError(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback
}

function dueCopy(days: number | null) {
  if (days === null) return '未设置截止日期'
  if (days < 0) return `已逾期 ${Math.abs(days)} 天`
  if (days === 0) return '今天截止'
  return `${days} 天后截止`
}

function weatherIconFor(condition?: string | null) {
  if (!condition) return Cloud
  if (condition.includes('雷')) return Lightning
  if (condition.includes('雪')) return Snowflake
  if (condition.includes('雨')) return CloudRain
  if (condition.includes('晴')) return Sun
  return Cloud
}

function temperatureCopy(value: number | null | undefined) {
  return value === null || value === undefined ? '--' : `${Math.round(value)}°`
}

function weatherUpdatedCopy(value: string | null) {
  if (!value) return '更新时间未知'
  return `更新于 ${new Date(value).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })}`
}

export function HomePage() {
  const { user } = useAuth()
  const [now, setNow] = useState(() => new Date())
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin'
  const today = localDateValue(now)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const feishuOverview = useQuery({
    queryKey: ['home', 'feishu-overview'],
    queryFn: () => api.get<FeishuOverview>('/feishu/overview'),
    staleTime: 30_000,
  })
  const requirements = useQuery({
    queryKey: ['home', 'requirements'],
    queryFn: () => api.get<FeishuRequirement[]>('/feishu/requirements'),
    staleTime: 30_000,
  })
  const reminders = useQuery({
    queryKey: ['home', 'reminders'],
    queryFn: () => api.get<FeishuRequirement[]>('/feishu/reminders'),
    staleTime: 30_000,
  })
  const knowledgeOverview = useQuery({
    queryKey: ['home', 'knowledge-overview'],
    queryFn: () => api.get<KnowledgeOverview>('/knowledge/overview'),
    staleTime: 60_000,
  })
  const usersOverview = useQuery({
    queryKey: ['home', 'users-overview'],
    queryFn: () => api.get<UserListResponse>('/admin/users?page=1&size=1'),
    enabled: isAdmin,
    staleTime: 60_000,
  })
  const activeUsersOverview = useQuery({
    queryKey: ['home', 'active-users-overview'],
    queryFn: () => api.get<UserListResponse>('/admin/users?page=1&size=1&status=active'),
    enabled: isAdmin,
    staleTime: 60_000,
  })
  const newUsersOverview = useQuery({
    queryKey: ['home', 'new-users-overview', today],
    queryFn: () => api.get<UserListResponse>(
      `/admin/users?page=1&size=1&registered_from=${today}&registered_to=${today}`,
    ),
    enabled: isAdmin,
    staleTime: 60_000,
  })
  const homeWeather = useQuery({
    queryKey: ['home', 'weather'],
    queryFn: () => api.get<HomeWeather>('/home/weather'),
    staleTime: 30_000,
    refetchInterval: (query) => {
      const data = query.state.data
      if (
        data?.status !== 'ready'
        || !data.next_refresh_at
      ) return false
      return Math.max(
        new Date(data.next_refresh_at).getTime() - Date.now(),
        30_000,
      )
    },
    refetchIntervalInBackground: false,
  })

  const attentionItems = useMemo(
    () => (reminders.data ?? [])
      .filter((item) => item.days_remaining !== null && item.days_remaining <= 3)
      .sort((left, right) => (left.days_remaining ?? 99) - (right.days_remaining ?? 99))
      .slice(0, 6),
    [reminders.data],
  )
  const attentionCounts = useMemo(() => ({
    overdue: attentionItems.filter((item) => (item.days_remaining ?? 0) < 0).length,
    today: attentionItems.filter((item) => item.days_remaining === 0).length,
    soon: attentionItems.filter((item) => (item.days_remaining ?? 0) > 0).length,
  }), [attentionItems])
  const requirementCounts = useMemo(() => ({
    notStarted: requirements.data?.filter((item) => item.status === 'not_started').length ?? 0,
    inProgress: requirements.data?.filter((item) => item.status === 'in_progress').length ?? 0,
    blocked: requirements.data?.filter((item) => item.status === 'blocked').length ?? 0,
    completed: requirements.data?.filter((item) => item.status === 'completed').length ?? 0,
  }), [requirements.data])
  const requirementTotal = feishuOverview.data?.requirement_count ?? requirements.data?.length ?? 0
  const completionRate = requirementTotal > 0
    ? Math.round((requirementCounts.completed / requirementTotal) * 100)
    : 0
  const readyRate = knowledgeOverview.data?.total_documents
    ? Math.round((knowledgeOverview.data.ready_documents / knowledgeOverview.data.total_documents) * 100)
    : 0
  const displayName = user?.real_name || user?.username || '你'
  const weatherData = homeWeather.data
  const todayWeather = weatherData?.status === 'ready' ? weatherData.today : null
  const WeatherIcon = weatherIconFor(todayWeather?.day_condition)
  const quickActions = [
    { to: '/chat', label: '开始提问', detail: '从知识库寻找答案', icon: ChatCircleDots },
    { to: '/feishu/new?category=requirement', label: '新建需求', detail: '记录内容与 DDL', icon: ClipboardText },
    { to: '/feishu/new?category=development_doc', label: '保存资料', detail: '收录链接或文字', icon: FilePlus },
    { to: '/feishu/new?category=credential', label: '保存账密', detail: '加密保管账号密钥', icon: Key },
    ...(isAdmin ? [{ to: '/knowledge', label: '知识入库', detail: '上传并建立索引', icon: Database }] : []),
  ]

  return (
    <div className="home-page">
      <header className="home-hero">
        <div className="home-hero-copy">
          <span className="home-eyebrow">TODAY · KNOWLEDGE WORKSPACE</span>
          <h1>{greetingFor(now)}，{displayName}</h1>
          <p>先处理最靠近截止时间的事情，再继续整理和检索知识。</p>
        </div>
        <time className="home-clock" dateTime={now.toISOString()}>
          <span>{now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
          <small>{now.toLocaleTimeString('zh-CN', { second: '2-digit' }).slice(-2)}</small>
        </time>
        <div className="home-context-column">
          <div className="home-date-card">
            <CalendarBlank weight="duotone" />
            <div>
              <strong>{now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}</strong>
              <span>{now.toLocaleDateString('zh-CN', { year: 'numeric', weekday: 'long' })}</span>
            </div>
          </div>
          <section className={`home-weather-card${weatherData?.stale ? ' is-stale' : ''}`} aria-label="所在城市天气">
            {weatherData?.status === 'ready' && todayWeather ? (
              <>
                <div className="home-weather-heading">
                  <WeatherIcon weight="duotone" />
                  <strong>{weatherData.city}</strong>
                  <span>{todayWeather.day_condition || '天气'}</span>
                </div>
                <div className="home-weather-temperature">
                  <strong>{temperatureCopy(todayWeather.low_celsius)} 至 {temperatureCopy(todayWeather.high_celsius)}</strong>
                  <span>{todayWeather.wind || '风向未知'}{todayWeather.wind_power ? ` · ${todayWeather.wind_power}级` : ''}</span>
                </div>
                <small>
                  {weatherData.stale || homeWeather.isError
                    ? '更新失败，显示上次结果'
                    : weatherUpdatedCopy(weatherData.updated_at)}
                </small>
              </>
            ) : weatherData?.status === 'missing_city' ? (
              <div className="home-weather-empty">
                <MapPin weight="duotone" />
                <span><strong>尚未设置城市</strong><small>设置后显示今日天气</small></span>
                <Link to="/settings/profile">去设置 <ArrowRight /></Link>
              </div>
            ) : homeWeather.isError ? (
              <div className="home-weather-empty is-error">
                <WarningCircle weight="duotone" />
                <span><strong>天气暂时无法获取</strong><small>请稍后重新加载</small></span>
                <button type="button" onClick={() => void homeWeather.refetch()}><ArrowClockwise />重试</button>
              </div>
            ) : (
              <div className="home-weather-loading" aria-label="天气加载中"><i /><span /></div>
            )}
          </section>
        </div>
      </header>

      <section className="home-quick-section" aria-labelledby="home-quick-title">
        <div className="home-section-label">
          <span id="home-quick-title">快捷开始</span>
          <small>常用操作一步直达</small>
        </div>
        <div className="home-quick-actions">
          {quickActions.map(({ to, label, detail, icon: Icon }) => (
            <Link to={to} className="home-quick-action" key={to}>
              <Icon weight="duotone" />
              <span><strong>{label}</strong><small>{detail}</small></span>
              <ArrowRight weight="bold" />
            </Link>
          ))}
        </div>
      </section>

      <div className="home-work-grid">
        <section className="home-panel home-attention-panel" aria-labelledby="attention-title">
          <div className="home-panel-heading">
            <div>
              <span className="home-panel-kicker"><Clock />今日关注</span>
              <h2 id="attention-title">离截止时间最近的事项</h2>
            </div>
            <Link to="/feishu/requirements">查看看板 <ArrowRight /></Link>
          </div>

          <div className="home-attention-summary" aria-label="临期事项汇总">
            <span className={attentionCounts.overdue ? 'danger' : ''}><strong>{attentionCounts.overdue}</strong>已逾期</span>
            <span><strong>{attentionCounts.today}</strong>今天截止</span>
            <span><strong>{attentionCounts.soon}</strong>三天内</span>
          </div>

          {reminders.isError ? (
            <p className="home-panel-error"><WarningCircle />{queryError(reminders.error, '待办暂时无法加载')}</p>
          ) : reminders.isLoading ? (
            <div className="home-timeline-loading" aria-label="正在加载待办"><i /><i /><i /></div>
          ) : attentionItems.length === 0 ? (
            <div className="home-calm-state">
              <CheckCircle weight="duotone" />
              <div><strong>目前没有紧急事项</strong><span>未来三天内没有待截止需求，可以从容推进。</span></div>
            </div>
          ) : (
            <ol className="home-attention-list">
              {attentionItems.map((item) => (
                <li className={item.days_remaining !== null && item.days_remaining < 0 ? 'overdue' : ''} key={item.id}>
                  <i aria-hidden="true" />
                  <Link to="/feishu/requirements">{item.title}</Link>
                  <span>{requirementStatusCopy[item.status]}</span>
                  <time dateTime={item.due_date ?? undefined}>{dueCopy(item.days_remaining)}</time>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="home-panel home-requirement-panel" aria-labelledby="requirement-title">
          <div className="home-panel-heading">
            <div>
              <span className="home-panel-kicker"><ClipboardText />需求概览</span>
              <h2 id="requirement-title">当前推进情况</h2>
            </div>
          </div>
          {requirements.isError || feishuOverview.isError ? (
            <p className="home-panel-error"><WarningCircle />需求统计暂时无法加载</p>
          ) : (
            <>
              <div className="home-requirement-total">
                <strong>{requirements.isLoading ? '--' : requirementTotal}</strong>
                <span>条需求</span>
                <small>{completionRate}% 已完成</small>
              </div>
              <div className="home-progress-track" aria-label={`需求完成率 ${completionRate}%`}>
                <span style={{ width: `${completionRate}%` }} />
              </div>
              <dl className="home-status-ledger">
                <div><dt><i className="not-started" />待开始</dt><dd>{requirementCounts.notStarted}</dd></div>
                <div><dt><i className="in-progress" />进行中</dt><dd>{requirementCounts.inProgress}</dd></div>
                <div><dt><i className="blocked" />已阻塞</dt><dd>{requirementCounts.blocked}</dd></div>
                <div><dt><i className="completed" />已完成</dt><dd>{requirementCounts.completed}</dd></div>
              </dl>
              <Link className="home-panel-link" to="/feishu/requirements">进入需求看板 <ArrowRight /></Link>
            </>
          )}
        </section>
      </div>

      <div className={`home-system-grid${isAdmin ? ' with-admin' : ''}`}>
        <section className="home-panel home-knowledge-panel" aria-labelledby="knowledge-title">
          <div className="home-panel-heading">
            <div>
              <span className="home-panel-kicker"><BookOpenText />知识库状态</span>
              <h2 id="knowledge-title">可用于问答的资料</h2>
            </div>
            <ShieldCheck className="home-heading-icon" weight="duotone" />
          </div>
          {knowledgeOverview.isError ? (
            <p className="home-panel-error"><WarningCircle />{queryError(knowledgeOverview.error, '知识库状态暂时无法加载')}</p>
          ) : (
            <>
              <div className="home-knowledge-metrics">
                <div><strong>{knowledgeOverview.data?.ready_documents ?? '--'}</strong><span>已就绪文档</span></div>
                <div><strong>{knowledgeOverview.data?.total_chunks ?? '--'}</strong><span>可检索分块</span></div>
                <div><strong>{knowledgeOverview.data?.processing_documents ?? '--'}</strong><span>处理中</span></div>
              </div>
              <div className="home-knowledge-health">
                <div><span>索引就绪度</span><strong>{readyRate}%</strong></div>
                <div className="home-progress-track"><span style={{ width: `${readyRate}%` }} /></div>
                {Boolean(knowledgeOverview.data?.failed_documents) && (
                  <small><WarningCircle />{knowledgeOverview.data?.failed_documents} 份文档处理失败</small>
                )}
              </div>
              <Link className="home-panel-link" to={isAdmin ? '/knowledge' : '/chat'}>
                {isAdmin ? '管理知识库' : '开始知识问答'} <ArrowRight />
              </Link>
            </>
          )}
        </section>

        {isAdmin && (
          <section className="home-panel home-admin-panel" aria-labelledby="admin-title">
            <div className="home-panel-heading">
              <div>
                <span className="home-panel-kicker"><UsersThree />管理数据</span>
                <h2 id="admin-title">账号使用概况</h2>
              </div>
              <span className="home-role-badge">{user?.role === 'super_admin' ? '超级管理员' : '管理员'}</span>
            </div>
            {usersOverview.isError || activeUsersOverview.isError || newUsersOverview.isError ? (
              <p className="home-panel-error"><WarningCircle />用户统计暂时无法加载</p>
            ) : (
              <div className="home-admin-metrics">
                <div><span>全部账号</span><strong>{usersOverview.data?.total ?? '--'}</strong></div>
                <div><span>正常账号</span><strong>{activeUsersOverview.data?.total ?? '--'}</strong></div>
                <div><span>今日新增</span><strong>{newUsersOverview.data?.total ?? '--'}</strong></div>
              </div>
            )}
            <Link className="home-panel-link" to="/admin/users">进入用户管理 <ArrowRight /></Link>
          </section>
        )}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import {
  Broadcast,
  ChartLineUp,
  CheckCircle,
  Database,
  Pulse,
  UsersThree,
} from '@phosphor-icons/react'
import { RefreshCw } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AnalyticsChart } from '../../components/analytics/AnalyticsChart'
import type { AnalyticsChartOption } from '../../components/analytics/AnalyticsChart'
import { InlineError } from '../../components/common/States'
import { PageHeader } from '../../components/common/PageHeader'
import { NumberTicker } from '../../components/magicui/number-ticker'
import { Button } from '../../components/ui/button'
import { useTheme } from '../../contexts/ThemeContext'
import { analyticsApi } from '../../lib/analyticsApi'
import { ApiError } from '../../lib/api'
import type {
  AnalyticsDistributionItem,
  AnalyticsOverview,
  AnalyticsWindowDays,
} from '../../types/api'


const WINDOWS: AnalyticsWindowDays[] = [7, 14, 30]

const roleLabels: Record<string, string> = {
  user: '普通用户',
  admin: '管理员',
  super_admin: '超级管理员',
}

const knowledgeLabels: Record<string, string> = {
  indexing: '处理中',
  completed: '已就绪',
  failed: '处理失败',
}

function percentage(value: number, total: number) {
  if (total <= 0) return 0
  return Math.round((value / total) * 100)
}

function sumBy(
  overview: AnalyticsOverview | undefined,
  key: 'registrations' | 'posts' | 'interactions' | 'documents',
) {
  return overview?.daily_activity.reduce(
    (total, point) => total + point[key],
    0,
  ) ?? 0
}

function displaySnapshot(value: string | undefined) {
  if (!value) return '正在生成快照'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value))
}

function chartPalette(dark: boolean) {
  return {
    text: dark ? '#b6b7c5' : '#626475',
    line: dark ? '#292d3d' : '#e1e2eb',
    tooltip: dark ? '#171a24' : '#ffffff',
    tooltipBorder: dark ? '#34394b' : '#dedee8',
    accent: dark ? '#998cff' : '#6959d9',
    blue: dark ? '#72a7ff' : '#557fd4',
    green: dark ? '#62c99e' : '#3f9c78',
    amber: dark ? '#e5a964' : '#c88743',
    danger: dark ? '#e68590' : '#bd4f5d',
  }
}

function distributionValues(
  values: AnalyticsDistributionItem[] | undefined,
  labels: Record<string, string>,
) {
  return (values ?? []).map((item) => ({
    name: labels[item.key] ?? item.key,
    value: item.value,
  }))
}

export function AnalyticsPage() {
  const { resolvedTheme } = useTheme()
  const reduceMotion = useReducedMotion()
  const [days, setDays] = useState<AnalyticsWindowDays>(14)
  const overview = useQuery({
    queryKey: ['admin-analytics', days],
    queryFn: () => analyticsApi.overview(days),
    staleTime: 45_000,
    refetchInterval: 60_000,
  })
  const palette = useMemo(
    () => chartPalette(resolvedTheme === 'dark'),
    [resolvedTheme],
  )

  const activityOption = useMemo<AnalyticsChartOption>(() => {
    const points = overview.data?.daily_activity ?? []
    const axisStyle = { color: palette.text, fontSize: 11 }
    return {
      animationDuration: reduceMotion ? 0 : 650,
      animationEasing: 'cubicOut',
      color: [palette.accent, palette.blue, palette.green, palette.amber],
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: palette.tooltip,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text },
      },
      legend: {
        top: 2,
        right: 4,
        itemWidth: 16,
        itemHeight: 7,
        textStyle: axisStyle,
      },
      grid: { left: 42, right: 18, top: 45, bottom: 34 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: points.map((point) => point.date.slice(5).replace('-', '/')),
        axisLabel: axisStyle,
        axisLine: { lineStyle: { color: palette.line } },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        axisLabel: axisStyle,
        splitLine: { lineStyle: { color: palette.line, type: 'dashed' } },
      },
      series: [
        {
          name: '新增账号',
          type: 'line',
          smooth: 0.35,
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { width: 2 },
          areaStyle: { opacity: 0.08 },
          data: points.map((point) => point.registrations),
        },
        {
          name: '发布动态',
          type: 'line',
          smooth: 0.35,
          symbol: 'none',
          lineStyle: { width: 2 },
          data: points.map((point) => point.posts),
        },
        {
          name: '社区互动',
          type: 'line',
          smooth: 0.35,
          symbol: 'none',
          lineStyle: { width: 2.5 },
          areaStyle: { opacity: 0.1 },
          data: points.map((point) => point.interactions),
        },
        {
          name: '知识入库',
          type: 'line',
          smooth: 0.35,
          symbol: 'none',
          lineStyle: { width: 2 },
          data: points.map((point) => point.documents),
        },
      ],
    }
  }, [overview.data, palette, reduceMotion])

  const roleOption = useMemo<AnalyticsChartOption>(() => ({
    animationDuration: reduceMotion ? 0 : 700,
    color: [palette.accent, palette.blue, palette.amber],
    tooltip: {
      trigger: 'item',
      backgroundColor: palette.tooltip,
      borderColor: palette.tooltipBorder,
      textStyle: { color: palette.text },
    },
    legend: {
      bottom: 0,
      icon: 'circle',
      textStyle: { color: palette.text, fontSize: 11 },
    },
    series: [{
      type: 'pie',
      radius: ['52%', '76%'],
      center: ['50%', '44%'],
      avoidLabelOverlap: true,
      itemStyle: {
        borderColor: palette.tooltip,
        borderWidth: 3,
        borderRadius: 5,
      },
      label: { show: false },
      emphasis: { scaleSize: 7 },
      data: distributionValues(overview.data?.user_roles, roleLabels),
    }],
  }), [overview.data?.user_roles, palette, reduceMotion])

  const knowledgeOption = useMemo<AnalyticsChartOption>(() => ({
    animationDuration: reduceMotion ? 0 : 650,
    color: [palette.green, palette.blue, palette.danger],
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: palette.tooltip,
      borderColor: palette.tooltipBorder,
      textStyle: { color: palette.text },
    },
    grid: { left: 74, right: 28, top: 18, bottom: 18 },
    xAxis: {
      type: 'value',
      minInterval: 1,
      axisLabel: { color: palette.text, fontSize: 11 },
      splitLine: { lineStyle: { color: palette.line, type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      axisTick: { show: false },
      axisLine: { show: false },
      axisLabel: { color: palette.text, fontSize: 11 },
      data: (overview.data?.knowledge_statuses ?? []).map(
        (item) => knowledgeLabels[item.key] ?? item.key,
      ),
    },
    series: [{
      type: 'bar',
      barWidth: 15,
      showBackground: true,
      backgroundStyle: { color: palette.line, borderRadius: 8 },
      itemStyle: {
        borderRadius: [0, 8, 8, 0],
        color: (params: { dataIndex: number }) => [
          palette.blue,
          palette.green,
          palette.danger,
        ][params.dataIndex] ?? palette.accent,
      },
      data: (overview.data?.knowledge_statuses ?? []).map(
        (item) => item.value,
      ),
    }],
  }), [overview.data?.knowledge_statuses, palette, reduceMotion])

  const summary = overview.data?.summary
  const activeRate = percentage(
    summary?.active_users ?? 0,
    summary?.total_users ?? 0,
  )
  const readyRate = percentage(
    summary?.completed_documents ?? 0,
    summary?.knowledge_documents ?? 0,
  )
  const metricItems = [
    {
      label: '正常账号',
      value: summary?.active_users,
      detail: `${activeRate}% 可正常访问`,
      icon: UsersThree,
    },
    {
      label: '知识就绪',
      value: summary?.completed_documents,
      detail: `${readyRate}% 已完成入库`,
      icon: Database,
    },
    {
      label: '公开动态',
      value: summary?.published_posts,
      detail: `${days} 天新增 ${sumBy(overview.data, 'posts')}`,
      icon: Broadcast,
    },
    {
      label: '社区互动',
      value: summary?.total_engagements,
      detail: `${days} 天新增 ${sumBy(overview.data, 'interactions')}`,
      icon: Pulse,
    },
  ]

  const errorMessage = overview.error instanceof ApiError
    ? overview.error.message
    : '数据洞察暂时无法加载'

  return (
    <motion.div
      className="mx-auto flex w-full max-w-[1500px] flex-col gap-6 px-5 py-6 lg:px-8 lg:py-8"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
    >
      <PageHeader
        eyebrow="OPERATIONS SIGNAL"
        title="数据洞察"
        description="从账号、知识入库与动态互动中读取当前系统的真实运行脉搏。"
        action={(
          <Button
            type="button"
            variant="outline"
            loading={overview.isFetching}
            onClick={() => void overview.refetch()}
          >
            {!overview.isFetching && <RefreshCw />}
            刷新快照
          </Button>
        )}
      />

      {overview.isError && <InlineError message={errorMessage} />}

      <section className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent" />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[var(--text-soft)]">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--success)] opacity-50" />
              <span className="relative inline-flex size-2 rounded-full bg-[var(--success)]" />
            </span>
            LIVE SNAPSHOT
          </div>
          <time className="font-mono text-xs text-[var(--text-faint)]">
            {displaySnapshot(overview.data?.generated_at)}
          </time>
        </div>
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--line)] lg:grid-cols-4 lg:divide-y-0">
          {metricItems.map(({ label, value, detail, icon: Icon }, index) => (
            <motion.article
              key={label}
              className="min-w-0 px-5 py-5 lg:px-6"
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduceMotion ? 0 : index * 0.055 }}
            >
              <div className="mb-3 flex items-center justify-between gap-3 text-sm text-[var(--text-soft)]">
                <span>{label}</span>
                <Icon className="text-[var(--accent)]" size={19} weight="duotone" />
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.strong
                  key={value ?? 'loading'}
                  className="block font-mono text-[clamp(1.75rem,3vw,2.55rem)] leading-none tracking-[-0.06em] text-[var(--text)]"
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                >
                  {value === undefined ? '—' : <NumberTicker value={value} />}
                </motion.strong>
              </AnimatePresence>
              <small className="mt-3 block truncate text-xs text-[var(--text-faint)]">
                {detail}
              </small>
            </motion.article>
          ))}
        </div>
      </section>

      <motion.section
        className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] lg:p-6"
        layout
      >
        <div className="mb-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="mb-1 flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-[var(--accent)]">
              <ChartLineUp weight="bold" />活动脉冲
            </span>
            <h2 className="m-0 text-xl font-semibold tracking-[-0.03em] text-[var(--text)]">
              业务事件随时间如何发生
            </h2>
            <p className="mt-2 text-sm text-[var(--text-soft)]">
              注册、动态、互动与知识入库使用同一自然日窗口对齐。
            </p>
          </div>
          <div className="relative flex rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] p-1" aria-label="趋势时间范围">
            {WINDOWS.map((windowDays) => (
              <button
                type="button"
                className="relative z-10 min-h-8 min-w-12 rounded-lg px-3 text-xs font-semibold text-[var(--text-soft)] transition focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                key={windowDays}
                aria-pressed={days === windowDays}
                onClick={() => setDays(windowDays)}
              >
                {days === windowDays && (
                  <motion.span
                    className="absolute inset-0 -z-10 rounded-lg bg-[var(--surface-strong)] shadow-sm"
                    layoutId="analytics-window"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                {windowDays}天
              </button>
            ))}
          </div>
        </div>
        <AnalyticsChart
          className="h-[320px] w-full lg:h-[390px]"
          label={`最近 ${days} 天账号、动态、互动和知识入库趋势图`}
          option={activityOption}
        />
        <div className="grid grid-cols-2 gap-2 border-t border-[var(--line)] pt-4 text-xs text-[var(--text-soft)] sm:grid-cols-4">
          <span><b className="font-mono text-[var(--text)]">{sumBy(overview.data, 'registrations')}</b> 新增账号</span>
          <span><b className="font-mono text-[var(--text)]">{sumBy(overview.data, 'posts')}</b> 发布动态</span>
          <span><b className="font-mono text-[var(--text)]">{sumBy(overview.data, 'interactions')}</b> 社区互动</span>
          <span><b className="font-mono text-[var(--text)]">{sumBy(overview.data, 'documents')}</b> 知识入库</span>
        </div>
      </motion.section>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <motion.section
          className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] lg:p-6"
          initial={reduceMotion ? false : { opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold tracking-[0.12em] text-[var(--accent)]">ACCOUNT MIX</span>
              <h2 className="mt-1 text-lg font-semibold text-[var(--text)]">账号角色构成</h2>
            </div>
            <UsersThree className="text-[var(--accent)]" size={24} weight="duotone" />
          </div>
          <AnalyticsChart
            className="h-[300px] w-full"
            label="普通用户、管理员和超级管理员账号占比图"
            option={roleOption}
          />
          <p className="m-0 flex items-center gap-2 text-xs text-[var(--text-soft)]">
            <CheckCircle className="text-[var(--success)]" weight="fill" />
            当前共有 {summary?.total_users ?? '—'} 个账号，{activeRate}% 状态正常。
          </p>
        </motion.section>

        <motion.section
          className="rounded-[var(--radius-lg)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)] lg:p-6"
          initial={reduceMotion ? false : { opacity: 0, x: 8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-semibold tracking-[0.12em] text-[var(--accent)]">KNOWLEDGE FLOW</span>
              <h2 className="mt-1 text-lg font-semibold text-[var(--text)]">知识处理状态</h2>
            </div>
            <Database className="text-[var(--accent)]" size={24} weight="duotone" />
          </div>
          <AnalyticsChart
            className="h-[300px] w-full"
            label="知识文档处理中、已就绪和处理失败数量条形图"
            option={knowledgeOption}
          />
          <p className="m-0 text-xs leading-5 text-[var(--text-soft)]">
            已就绪文档可直接参与检索；处理中与失败项仍保留在统计中，方便定位入库积压。
          </p>
        </motion.section>
      </div>
    </motion.div>
  )
}

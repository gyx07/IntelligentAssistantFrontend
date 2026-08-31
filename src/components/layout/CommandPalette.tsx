import {
  BookOpenText,
  ChartLineUp,
  Broadcast,
  CalendarDots,
  ChatCircleDots,
  ClipboardText,
  FilePlus,
  HouseLine,
  Key,
  MagnifyingGlass,
  PaperPlaneTilt,
  Stack,
  UsersThree,
} from '@phosphor-icons/react'
import { Dialog } from '@radix-ui/themes'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { preloadRoute } from '../../routes/routeRegistry'
import type { UserRole } from '../../types/api'

type CommandItem = {
  to: string
  label: string
  description: string
  group: '工作台' | '资料空间' | '系统管理'
  keywords: string
  icon: typeof MagnifyingGlass
}

const workspaceCommands: CommandItem[] = [
  {
    to: '/home',
    label: '回到首页',
    description: '查看今日事项、天气和系统概览',
    group: '工作台',
    keywords: 'home today 首页 今日 概览',
    icon: HouseLine,
  },
  {
    to: '/chat',
    label: '开始知识问答',
    description: '检索知识库并与 AI 助手协作',
    group: '工作台',
    keywords: 'chat ai knowledge 问答 对话 提问',
    icon: ChatCircleDots,
  },
  {
    to: '/social',
    label: '打开动态广场',
    description: '浏览分享，发布文字、图片和链接',
    group: '工作台',
    keywords: 'social feed share 动态 分享 交流',
    icon: Broadcast,
  },
  {
    to: '/activities',
    label: '打开活动广场',
    description: '查看活动时间和抢取限量名额',
    group: '工作台',
    keywords: 'activity event seat 活动 报名 名额 秒杀',
    icon: CalendarDots,
  },
  {
    to: '/feishu/new',
    label: '新建飞书资料',
    description: '保存需求、文档、账密或临时资料',
    group: '资料空间',
    keywords: 'feishu new create 飞书 新建 资料',
    icon: FilePlus,
  },
  {
    to: '/feishu/library',
    label: '打开资料库',
    description: '搜索和查看已经整理的飞书资料',
    group: '资料空间',
    keywords: 'library files 飞书 资料库 文档',
    icon: Stack,
  },
  {
    to: '/feishu/requirements',
    label: '打开需求看板',
    description: '按状态查看和推进需求',
    group: '资料空间',
    keywords: 'requirements board kanban 需求 看板 状态',
    icon: ClipboardText,
  },
  {
    to: '/feishu/credentials',
    label: '打开账密与密钥',
    description: '管理加密保存的敏感资料',
    group: '资料空间',
    keywords: 'credentials secret password 账密 密钥',
    icon: Key,
  },
]

const managementCommands: CommandItem[] = [
  {
    to: '/admin/activities',
    label: '管理活动',
    description: '创建活动并查看最终报名名单',
    group: '系统管理',
    keywords: 'activity admin capacity 活动 管理 名额',
    icon: CalendarDots,
  },
  {
    to: '/admin/analytics',
    label: '查看数据洞察',
    description: '查看账号、知识库和动态广场运行趋势',
    group: '系统管理',
    keywords: 'analytics dashboard metrics 数据 洞察 趋势 看板',
    icon: ChartLineUp,
  },
  {
    to: '/knowledge',
    label: '管理知识库',
    description: '上传文档、查看入库状态并验证检索',
    group: '系统管理',
    keywords: 'knowledge upload vector 知识库 上传 检索',
    icon: BookOpenText,
  },
  {
    to: '/admin/users',
    label: '管理用户',
    description: '查询账号、角色和访问状态',
    group: '系统管理',
    keywords: 'users admin access 用户 权限 角色',
    icon: UsersThree,
  },
]

const groupOrder: CommandItem['group'][] = ['工作台', '资料空间', '系统管理']

export function CommandPalette({ role, collapsed = false }: { role?: UserRole; collapsed?: boolean }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const commands = useMemo(
    () => role && role !== 'user'
      ? [...workspaceCommands, ...managementCommands]
      : workspaceCommands,
    [role],
  )
  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase()
    if (!normalized) return commands
    return commands.filter((command) => (
      `${command.label} ${command.description} ${command.keywords}`
        .toLocaleLowerCase()
        .includes(normalized)
    ))
  }, [commands, query])

  useEffect(() => {
    function openFromKeyboard(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', openFromKeyboard)
    return () => window.removeEventListener('keydown', openFromKeyboard)
  }, [])

  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  function goTo(command: CommandItem) {
    setOpen(false)
    setQuery('')
    navigate(command.to)
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) setQuery('')
      }}
    >
      <Dialog.Trigger>
        <button
          type="button"
          className={`command-trigger${collapsed ? ' compact' : ''}`}
          aria-label="打开快速导航"
          title={collapsed ? '快速导航 Ctrl+K' : undefined}
        >
          <MagnifyingGlass weight="bold" />
          {!collapsed && <><span>快速导航</span><kbd>Ctrl K</kbd></>}
        </button>
      </Dialog.Trigger>
      <Dialog.Content className="command-dialog" maxWidth="660px">
        <Dialog.Title className="sr-only">快速导航</Dialog.Title>
        <Dialog.Description className="sr-only">
          搜索并打开现有工作台页面。
        </Dialog.Description>
        <div className="command-search">
          <MagnifyingGlass weight="bold" />
          <input
            autoFocus
            value={query}
            placeholder="搜索页面或操作"
            aria-label="搜索页面或操作"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => filtered.length > 0 ? (index + 1) % filtered.length : 0)
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => filtered.length > 0 ? (index - 1 + filtered.length) % filtered.length : 0)
              }
              if (event.key === 'Enter' && filtered[activeIndex]) {
                event.preventDefault()
                goTo(filtered[activeIndex])
              }
            }}
          />
          <kbd>ESC</kbd>
        </div>
        <div className="command-results">
          {filtered.length === 0 ? (
            <div className="command-empty">
              <PaperPlaneTilt weight="duotone" />
              <strong>没有匹配的入口</strong>
              <span>换一个关键词试试</span>
            </div>
          ) : groupOrder.map((group) => {
            const items = filtered.filter((item) => item.group === group)
            if (items.length === 0) return null
            return (
              <section className="command-group" key={group} aria-labelledby={`command-${group}`}>
                <h2 id={`command-${group}`}>{group}</h2>
                <div>
                  {items.map((command) => {
                    const Icon = command.icon
                    return (
                      <button
                        type="button"
                        className={filtered[activeIndex]?.to === command.to ? 'active' : ''}
                        key={command.to}
                        onMouseEnter={() => {
                          setActiveIndex(filtered.indexOf(command))
                          preloadRoute(command.to)
                        }}
                        onFocus={() => preloadRoute(command.to)}
                        onClick={() => goTo(command)}
                      >
                        <span className="command-item-icon"><Icon weight="duotone" /></span>
                        <span><strong>{command.label}</strong><small>{command.description}</small></span>
                        <kbd>↵</kbd>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
        <footer className="command-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> 浏览</span>
          <span><kbd>↵</kbd> 打开</span>
          <span><kbd>ESC</kbd> 关闭</span>
        </footer>
      </Dialog.Content>
    </Dialog.Root>
  )
}

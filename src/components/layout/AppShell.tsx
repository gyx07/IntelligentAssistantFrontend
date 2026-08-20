import {
  BookOpenText,
  CaretRight,
  ChatCircleDots,
  ClipboardText,
  FilePlus,
  Key,
  HouseLine,
  PaperPlaneTilt,
  Stack,
  UsersThree,
} from '@phosphor-icons/react'
import { useState, type CSSProperties } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Brand } from '../common/Brand'
import { ResizeHandle, usePersistentPanelWidth } from '../common/ResizeHandle'
import { AccountMenu } from './AccountMenu'

type NavigationItem = {
  to: string
  label: string
  icon: typeof ChatCircleDots
  children?: NavigationItem[]
}

const primaryNav: NavigationItem[] = [
  { to: '/home', label: '首页', icon: HouseLine },
  { to: '/chat', label: '知识问答', icon: ChatCircleDots },
  {
    to: '/feishu/library',
    label: '飞书资料',
    icon: PaperPlaneTilt,
    children: [
      { to: '/feishu/new', label: '新建资料', icon: FilePlus },
      { to: '/feishu/library', label: '资料库', icon: Stack },
      { to: '/feishu/requirements', label: '需求看板', icon: ClipboardText },
      { to: '/feishu/credentials', label: '账密与密钥', icon: Key },
    ],
  },
]

const adminNav: NavigationItem[] = [
  { to: '/knowledge', label: '知识库', icon: BookOpenText },
  { to: '/admin/users', label: '用户管理', icon: UsersThree },
]

export function AppShell() {
  const { user } = useAuth()
  const location = useLocation()
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({})
  const [sidebarWidth, setSidebarWidth] = usePersistentPanelWidth(
    'layout:sidebar-width',
    248,
    200,
    360,
  )
  const navItems = user?.role !== 'user' ? [...primaryNav, ...adminNav] : primaryNav
  const frameStyle = {
    '--app-sidebar-width': `${sidebarWidth}px`,
  } as CSSProperties

  return (
    <div className="app-frame" style={frameStyle}>
      <aside className="app-sidebar">
        <div className="sidebar-brand"><Brand /></div>
        <nav className="sidebar-nav" aria-label="主导航">
          <p className="nav-group-label">工作台</p>
          {navItems.map(({ to, label, icon: Icon, children }) => {
            const isFeishuActive = to.startsWith('/feishu') && location.pathname.startsWith('/feishu')
            const isExpanded = children ? (expandedMenus[to] ?? isFeishuActive) : false
            return (
              <div className={`nav-tree${isFeishuActive ? ' active' : ''}`} key={to}>
                {children ? (
                  <button
                    type="button"
                    className={`nav-item nav-tree-toggle${isFeishuActive ? ' active' : ''}`}
                    aria-expanded={isExpanded}
                    aria-controls={`submenu-${to.replaceAll('/', '-')}`}
                    onClick={() => setExpandedMenus((current) => ({
                      ...current,
                      [to]: !isExpanded,
                    }))}
                  >
                    <Icon size={20} weight="duotone" />
                    <span>{label}</span>
                    <CaretRight className="nav-tree-caret" size={14} weight="bold" />
                  </button>
                ) : (
                  <NavLink
                    className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
                    to={to}
                  >
                    <Icon size={20} weight="duotone" />
                    <span>{label}</span>
                  </NavLink>
                )}
                {children && isExpanded && (
                  <div
                    className="nav-submenu"
                    id={`submenu-${to.replaceAll('/', '-')}`}
                    aria-label={`${label}子导航`}
                  >
                    {children.map(({ to: childTo, label: childLabel, icon: ChildIcon }) => (
                      <NavLink
                        className={({ isActive }) => `nav-subitem${isActive ? ' active' : ''}`}
                        key={childTo}
                        to={childTo}
                      >
                        <ChildIcon size={15} weight="regular" />
                        <span>{childLabel}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
        <div className="sidebar-footer">
          <AccountMenu />
        </div>
      </aside>
      <ResizeHandle
        ariaLabel="调整主导航宽度"
        className="app-sidebar-resizer"
        value={sidebarWidth}
        min={200}
        max={360}
        defaultValue={248}
        onChange={setSidebarWidth}
      />

      <header className="mobile-header">
        <Brand />
        <AccountMenu compact />
      </header>

      <main className="app-main"><Outlet /></main>

      <nav className="mobile-nav" aria-label="移动端主导航">
        {navItems.slice(0, 4).map(({ to, label, icon: Icon }) => (
          <NavLink
            className={({ isActive }) => `mobile-nav-item${isActive ? ' active' : ''}`}
            key={to}
            to={to}
          >
            <Icon size={21} weight="duotone" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

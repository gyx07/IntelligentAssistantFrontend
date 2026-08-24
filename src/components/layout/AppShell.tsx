import {
  BookOpenText,
  CaretRight,
  ChatCircleDots,
  ClipboardText,
  FilePlus,
  Key,
  HouseLine,
  PaperPlaneTilt,
  SidebarSimple,
  Stack,
  UsersThree,
} from '@phosphor-icons/react'
import { useEffect, useState, type CSSProperties } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Brand } from '../common/Brand'
import { ResizeHandle, usePersistentPanelWidth } from '../common/ResizeHandle'
import { AccountMenu } from './AccountMenu'
import { CommandPalette } from './CommandPalette'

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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => (
    localStorage.getItem('layout:sidebar-collapsed') === 'true'
  ))
  const [sidebarWidth, setSidebarWidth] = usePersistentPanelWidth(
    'layout:sidebar-width',
    248,
    200,
    360,
  )
  const navItems = user?.role !== 'user' ? [...primaryNav, ...adminNav] : primaryNav
  const frameStyle = {
    '--app-sidebar-width': `${sidebarCollapsed ? 76 : sidebarWidth}px`,
  } as CSSProperties

  useEffect(() => {
    localStorage.setItem('layout:sidebar-collapsed', String(sidebarCollapsed))
  }, [sidebarCollapsed])

  function renderNavigationItems(items: NavigationItem[]) {
    return items.map(({ to, label, icon: Icon, children }) => {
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
              title={sidebarCollapsed ? label : undefined}
              onClick={() => {
                if (sidebarCollapsed) {
                  setSidebarCollapsed(false)
                  setExpandedMenus((current) => ({ ...current, [to]: true }))
                  return
                }
                setExpandedMenus((current) => ({ ...current, [to]: !isExpanded }))
              }}
            >
              <Icon size={20} weight="duotone" />
              <span>{label}</span>
              <CaretRight className="nav-tree-caret" size={14} weight="bold" />
            </button>
          ) : (
            <NavLink
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
              to={to}
              title={sidebarCollapsed ? label : undefined}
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
    })
  }

  return (
    <div className={`app-frame${sidebarCollapsed ? ' sidebar-collapsed' : ''}`} style={frameStyle}>
      <aside className={`app-sidebar${sidebarCollapsed ? ' collapsed' : ''}`}>
        <div className="sidebar-brand">
          <Brand compact={sidebarCollapsed} />
          <button
            type="button"
            className="sidebar-collapse-toggle"
            aria-label={sidebarCollapsed ? '展开主导航' : '折叠主导航'}
            title={sidebarCollapsed ? '展开主导航' : '折叠主导航'}
            aria-pressed={sidebarCollapsed}
            onClick={() => setSidebarCollapsed((value) => !value)}
          >
            <SidebarSimple weight={sidebarCollapsed ? 'duotone' : 'regular'} />
          </button>
        </div>
        <CommandPalette role={user?.role} collapsed={sidebarCollapsed} />
        <nav className="sidebar-nav" aria-label="主导航">
          <p className="nav-group-label">工作台</p>
          {renderNavigationItems(primaryNav.slice(0, 2))}
          <p className="nav-group-label nav-group-secondary">资料空间</p>
          {renderNavigationItems(primaryNav.slice(2))}
          {user?.role !== 'user' && (
            <>
              <p className="nav-group-label nav-group-secondary">系统管理</p>
              {renderNavigationItems(adminNav)}
            </>
          )}
        </nav>
        <div className="sidebar-footer">
          <AccountMenu compact={sidebarCollapsed} />
        </div>
      </aside>
      {!sidebarCollapsed && (
        <ResizeHandle
          ariaLabel="调整主导航宽度"
          className="app-sidebar-resizer"
          value={sidebarWidth}
          min={200}
          max={360}
          defaultValue={248}
          onChange={setSidebarWidth}
        />
      )}

      <header className="mobile-header">
        <Brand />
        <AccountMenu compact />
      </header>

      <main className="app-main">
        <div className="route-stage" key={location.pathname}><Outlet /></div>
      </main>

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

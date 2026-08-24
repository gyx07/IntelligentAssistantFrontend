import {
  CaretUpDown,
  Desktop,
  Moon,
  Palette,
  ShieldCheck,
  SignOut,
  Sun,
  UserCircle,
} from '@phosphor-icons/react'
import { AlertDialog, Avatar, Button, DropdownMenu } from '@radix-ui/themes'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme, type ThemePreference } from '../../contexts/ThemeContext'

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const initials = (user?.real_name || user?.display_name || '知').slice(0, 2)
  const displayName = user?.real_name || user?.display_name || '当前用户'
  const roleLabel = user?.role === 'super_admin'
    ? '超级管理员'
    : user?.role === 'admin' ? '管理员' : '普通用户'

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    // 即使服务端令牌已经失效，也必须完成本地退出并返回登录页。
    await logout().catch(() => undefined)
    navigate('/login', { replace: true })
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          <button
            type="button"
            className={`account-trigger${compact ? ' compact' : ''}`}
            aria-label="打开账户菜单"
          >
            <Avatar
              src={user?.avatar_url || undefined}
              fallback={initials}
              radius="full"
              size="2"
            />
            {!compact && (
              <>
                <span className="account-summary">
                  <strong>{displayName}</strong>
                  <small>{roleLabel}</small>
                </span>
                <CaretUpDown className="account-trigger-caret" />
              </>
            )}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          className="account-menu"
          align={compact ? 'end' : 'start'}
          side={compact ? 'bottom' : 'top'}
          sideOffset={8}
        >
          <div className="account-menu-identity">
            <Avatar
              src={user?.avatar_url || undefined}
              fallback={initials}
              radius="full"
              size="2"
            />
            <div>
              <strong>{displayName}</strong>
              <span>{user?.email || user?.phone}</span>
            </div>
          </div>
          <DropdownMenu.Separator />
          <DropdownMenu.Item asChild>
            <Link to="/settings/profile"><UserCircle />个人资料</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item asChild>
            <Link to="/settings/security"><ShieldCheck />账户安全</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger><Palette />主题</DropdownMenu.SubTrigger>
            <DropdownMenu.SubContent className="theme-menu" sideOffset={8}>
              <DropdownMenu.RadioGroup
                value={theme}
                onValueChange={(value) => setTheme(value as ThemePreference)}
              >
                <DropdownMenu.RadioItem value="light"><Sun />亮色</DropdownMenu.RadioItem>
                <DropdownMenu.RadioItem value="dark"><Moon />暗色</DropdownMenu.RadioItem>
                <DropdownMenu.RadioItem value="system"><Desktop />跟随系统</DropdownMenu.RadioItem>
              </DropdownMenu.RadioGroup>
            </DropdownMenu.SubContent>
          </DropdownMenu.Sub>
          <DropdownMenu.Separator />
          <DropdownMenu.Item
            color="red"
            disabled={loggingOut}
            onSelect={() => setLogoutOpen(true)}
          >
            <SignOut />{loggingOut ? '正在退出' : '退出登录'}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>

      <AlertDialog.Root open={logoutOpen} onOpenChange={setLogoutOpen}>
        <AlertDialog.Content maxWidth="420px">
          <AlertDialog.Title>确定退出登录？</AlertDialog.Title>
          <AlertDialog.Description>
            退出后需要重新验证登录账号才能访问工作台。
          </AlertDialog.Description>
          <div className="dialog-actions">
            <AlertDialog.Cancel>
              <Button variant="soft" color="gray" disabled={loggingOut}>继续使用</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action>
              <Button color="red" loading={loggingOut} onClick={() => void handleLogout()}>
                确认退出
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </>
  )
}

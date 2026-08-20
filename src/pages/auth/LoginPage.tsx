import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeSlash } from '@phosphor-icons/react'
import { Button, IconButton, TextField } from '@radix-ui/themes'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { InlineError } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { ApiError } from '../../lib/api'
import { AuthLayout } from './AuthLayout'

export function LoginPage() {
  const { isAuthenticated, login } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (isAuthenticated) return <Navigate to="/home" replace />

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setSubmitting(true)
    setError('')
    try {
      const nextUser = await login({
        identifier: String(form.get('identifier') || ''),
        password: String(form.get('password') || ''),
      })
      showToast({
        title: '登录成功',
        description: `欢迎回来，${nextUser.real_name || nextUser.username}`,
      })
      const target = (location.state as { from?: string } | null)?.from || '/home'
      navigate(target, { replace: true })
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '暂时无法登录，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="欢迎回来"
      description="使用用户名或邮箱继续进入知识工作台。"
      footer={<span>还没有账号？ <Link to="/register">创建账号</Link></span>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        {error && <InlineError message={error} />}
        <label className="field-block">
          <span>用户名或邮箱</span>
          <TextField.Root
            name="identifier"
            placeholder="name@example.com"
            size="3"
            required
            autoComplete="username"
          />
        </label>
        <label className="field-block">
          <span>密码</span>
          <TextField.Root
            name="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="输入登录密码"
            size="3"
            required
            autoComplete="current-password"
          >
            <TextField.Slot side="right">
              <IconButton
                type="button"
                variant="ghost"
                color="gray"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeSlash /> : <Eye />}
              </IconButton>
            </TextField.Slot>
          </TextField.Root>
        </label>
        <Button size="3" type="submit" loading={submitting}>
          登录 <ArrowRight weight="bold" />
        </Button>
      </form>
    </AuthLayout>
  )
}

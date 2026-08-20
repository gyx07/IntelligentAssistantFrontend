import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import { Button, TextField } from '@radix-ui/themes'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { InlineError } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import { AuthLayout } from './AuthLayout'

export function RegisterPage() {
  const { isAuthenticated, register } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [email, setEmail] = useState('')
  const [emailCode, setEmailCode] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (countdown <= 0) return undefined
    const timer = window.setInterval(() => {
      setCountdown((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countdown])

  if (isAuthenticated) return <Navigate to="/home" replace />

  async function handleSendCode() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('请输入有效的邮箱地址')
      return
    }
    setSendingCode(true)
    setError('')
    try {
      const response = await api.post<{
        message: string
        expires_in: number
        retry_after: number
      }>('/user/registration-codes', { email })
      setCountdown(response.retry_after)
      showToast({
        title: '验证码请求已受理',
        description: response.message,
      })
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 429) {
        setCountdown(reason.retryAfter ?? 60)
      }
      setError(reason instanceof ApiError ? reason.message : '验证码暂时无法发送，请稍后重试')
    } finally {
      setSendingCode(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    const confirmation = String(form.get('confirmation') || '')
    if (password !== confirmation) {
      setError('两次输入的密码不一致')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const nextUser = await register({
        username: String(form.get('username') || ''),
        email: String(form.get('email') || ''),
        email_code: String(form.get('email_code') || ''),
        password,
        real_name: String(form.get('real_name') || '') || undefined,
      })
      showToast({
        title: '账号创建成功',
        description: `${nextUser.username}，现在可以登录了`,
      })
      navigate('/login', { replace: true })
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '暂时无法注册，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="创建知识空间"
      description="完成注册后即可开始构建属于你的问答记录。"
      footer={<span>已有账号？ <Link to="/login">直接登录</Link></span>}
    >
      <form className="auth-form auth-form-register" onSubmit={handleSubmit}>
        {error && <InlineError message={error} />}
        <div className="form-grid">
          <label className="field-block">
            <span>用户名</span>
            <TextField.Root name="username" size="3" required minLength={1} maxLength={50} />
          </label>
          <label className="field-block">
            <span>真实姓名 <small>选填</small></span>
            <TextField.Root name="real_name" size="3" maxLength={100} />
          </label>
        </div>
        <label className="field-block">
          <span>邮箱</span>
          <TextField.Root
            name="email"
            type="email"
            size="3"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setEmailCode('')
              setCountdown(0)
            }}
          />
        </label>
        <label className="field-block">
          <span>邮箱验证码</span>
          <div className="verification-code-row">
            <TextField.Root
              name="email_code"
              size="3"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="输入 6 位验证码"
              value={emailCode}
              onChange={(event) => setEmailCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
            <Button
              type="button"
              size="3"
              variant="soft"
              loading={sendingCode}
              disabled={sendingCode || submitting || countdown > 0 || !email.trim()}
              onClick={() => void handleSendCode()}
            >
              {countdown > 0 ? `${countdown} 秒后重发` : '获取验证码'}
            </Button>
          </div>
        </label>
        <div className="form-grid">
          <label className="field-block">
            <span>密码</span>
            <TextField.Root name="password" type="password" size="3" required minLength={8} />
          </label>
          <label className="field-block">
            <span>确认密码</span>
            <TextField.Root name="confirmation" type="password" size="3" required minLength={8} />
          </label>
        </div>
        <p className="form-help">密码至少 8 个字符，请勿使用容易猜测的组合。</p>
        <Button size="3" type="submit" loading={submitting}>
          创建账号 <ArrowRight weight="bold" />
        </Button>
      </form>
    </AuthLayout>
  )
}

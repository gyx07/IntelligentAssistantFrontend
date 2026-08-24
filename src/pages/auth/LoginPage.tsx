import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeSlash } from '@phosphor-icons/react'
import { Button, IconButton, Tabs, TextField } from '@radix-ui/themes'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { InlineError } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import { submitFormOnEnter } from '../../lib/formKeyboard'
import { isValidMainlandPhone } from '../../lib/phone'
import type { VerificationCodeResponse } from '../../types/api'
import { AuthLayout } from './AuthLayout'

type LoginMode = 'password' | 'phone-code'

export function LoginPage() {
  const { isAuthenticated, loginWithPassword, loginWithPhoneCode } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [mode, setMode] = useState<LoginMode>('password')
  const [showPassword, setShowPassword] = useState(false)
  const [phone, setPhone] = useState('')
  const [phoneCode, setPhoneCode] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [sendingCode, setSendingCode] = useState(false)
  const [submitting, setSubmitting] = useState(false)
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
    if (!isValidMainlandPhone(phone)) {
      setError('请输入有效的中国大陆手机号')
      return
    }
    setSendingCode(true)
    setError('')
    try {
      const response = await api.post<VerificationCodeResponse>('/user/phone-login-codes', { phone })
      setCountdown(response.retry_after)
      showToast({ title: '验证码请求已受理', description: response.message })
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
    setSubmitting(true)
    setError('')
    try {
      const nextUser = mode === 'password'
        ? await loginWithPassword({
            identifier: String(form.get('identifier') || ''),
            password: String(form.get('password') || ''),
          })
        : await loginWithPhoneCode({
            phone: String(form.get('phone') || ''),
            phone_code: String(form.get('phone_code') || ''),
          })
      showToast({
        title: '登录成功',
        description: `欢迎回来，${nextUser.real_name || nextUser.display_name}`,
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
      description="使用邮箱、手机号密码或短信验证码进入知识工作台。"
      footer={<span>还没有账号？ <Link to="/register">创建账号</Link></span>}
    >
      <form className="auth-form" onSubmit={handleSubmit} onKeyDown={submitFormOnEnter}>
        <Tabs.Root
          className="auth-method-tabs"
          value={mode}
          onValueChange={(value) => {
            setMode(value as LoginMode)
            setError('')
          }}
        >
          <Tabs.List className="auth-method-list">
            <Tabs.Trigger value="password">密码登录</Tabs.Trigger>
            <Tabs.Trigger value="phone-code">短信登录</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="password" className="auth-method-content">
            <label className="field-block">
              <span>邮箱或手机号</span>
              <TextField.Root
                name="identifier"
                placeholder="name@example.com / 13800000000"
                size="3"
                required={mode === 'password'}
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
                required={mode === 'password'}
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
          </Tabs.Content>
          <Tabs.Content value="phone-code" className="auth-method-content">
            <label className="field-block">
              <span>手机号</span>
              <TextField.Root
                name="phone"
                type="tel"
                size="3"
                required={mode === 'phone-code'}
                autoComplete="tel"
                placeholder="13800000000"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value)
                  setPhoneCode('')
                  setCountdown(0)
                }}
              />
            </label>
            <label className="field-block">
              <span>短信验证码</span>
              <div className="verification-code-row">
                <TextField.Root
                  name="phone_code"
                  size="3"
                  required={mode === 'phone-code'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="输入 6 位验证码"
                  value={phoneCode}
                  onChange={(event) => setPhoneCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                />
                <Button
                  type="button"
                  size="3"
                  variant="soft"
                  loading={sendingCode}
                  disabled={sendingCode || submitting || countdown > 0 || !phone.trim()}
                  onClick={() => void handleSendCode()}
                >
                  {countdown > 0 ? `${countdown} 秒后重发` : '获取验证码'}
                </Button>
              </div>
            </label>
            <p className="auth-dev-hint">内测开发阶段，手机验证码统一为 111111。</p>
          </Tabs.Content>
        </Tabs.Root>
        {error && <InlineError message={error} />}
        <Button size="3" type="submit" loading={submitting}>
          {mode === 'password' ? '登录' : '验证码登录'} <ArrowRight weight="bold" />
        </Button>
      </form>
    </AuthLayout>
  )
}

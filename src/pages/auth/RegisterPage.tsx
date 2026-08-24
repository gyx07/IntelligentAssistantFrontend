import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import { Button, Tabs, TextField } from '@radix-ui/themes'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { InlineError } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import { submitFormOnEnter } from '../../lib/formKeyboard'
import { isValidMainlandPhone } from '../../lib/phone'
import type { VerificationCodeResponse } from '../../types/api'
import { AuthLayout } from './AuthLayout'

type RegisterMode = 'email' | 'phone'

export function RegisterPage() {
  const { isAuthenticated, registerWithEmail, registerWithPhone } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [mode, setMode] = useState<RegisterMode>('email')
  const [submitting, setSubmitting] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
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
    const contact = mode === 'email' ? email : phone
    const valid = mode === 'email'
      ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim())
      : isValidMainlandPhone(contact)
    if (!valid) {
      setError(mode === 'email' ? '请输入有效的邮箱地址' : '请输入有效的中国大陆手机号')
      return
    }
    setSendingCode(true)
    setError('')
    try {
      const response = mode === 'email'
        ? await api.post<VerificationCodeResponse>('/user/registration-codes', { email })
        : await api.post<VerificationCodeResponse>('/user/phone-registration-codes', { phone })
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
      const common = {
        display_name: String(form.get('display_name') || '').trim() || undefined,
        password,
        real_name: String(form.get('real_name') || '').trim() || undefined,
      }
      const nextUser = mode === 'email'
        ? await registerWithEmail({
            ...common,
            email: String(form.get('email') || ''),
            email_code: String(form.get('email_code') || ''),
          })
        : await registerWithPhone({
            ...common,
            phone: String(form.get('phone') || ''),
            phone_code: String(form.get('phone_code') || ''),
          })
      showToast({
        title: '账号创建成功',
        description: `${nextUser.display_name}，已为你自动登录`,
      })
      navigate('/home', { replace: true })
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
      <form className="auth-form auth-form-register" onSubmit={handleSubmit} onKeyDown={submitFormOnEnter}>
        <Tabs.Root
          className="auth-method-tabs"
          value={mode}
          onValueChange={(value) => {
            setMode(value as RegisterMode)
            setCode('')
            setCountdown(0)
            setError('')
          }}
        >
          <Tabs.List className="auth-method-list">
            <Tabs.Trigger value="email">邮箱注册</Tabs.Trigger>
            <Tabs.Trigger value="phone">手机号注册</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="email" className="auth-method-content">
            <label className="field-block">
              <span>邮箱</span>
              <TextField.Root
                name="email"
                type="email"
                size="3"
                required={mode === 'email'}
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setCode('')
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
                  required={mode === 'email'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="输入 6 位验证码"
                  value={mode === 'email' ? code : ''}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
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
          </Tabs.Content>
          <Tabs.Content value="phone" className="auth-method-content">
            <label className="field-block">
              <span>手机号</span>
              <TextField.Root
                name="phone"
                type="tel"
                size="3"
                required={mode === 'phone'}
                autoComplete="tel"
                placeholder="13800000000"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value)
                  setCode('')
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
                  required={mode === 'phone'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="输入 6 位验证码"
                  value={mode === 'phone' ? code : ''}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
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
        <div className="form-grid">
          <label className="field-block">
            <span>用户名 <small>选填</small></span>
            <TextField.Root
              name="display_name"
              size="3"
              minLength={1}
              maxLength={50}
              placeholder="留空自动生成知序用户名"
              autoComplete="nickname"
            />
          </label>
          <label className="field-block">
            <span>真实姓名 <small>选填</small></span>
            <TextField.Root name="real_name" size="3" maxLength={100} />
          </label>
        </div>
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

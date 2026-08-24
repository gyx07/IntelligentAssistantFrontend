import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCircle, DeviceMobile, ShieldCheck } from '@phosphor-icons/react'
import { Button, Dialog, TextField } from '@radix-ui/themes'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import { isValidMainlandPhone } from '../../lib/phone'
import type { User, VerificationCodeResponse } from '../../types/api'
import { InlineError } from '../common/States'

interface PhoneBindingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onBound: (user: User) => void
}

export function PhoneBindingDialog({
  open,
  onOpenChange,
  onBound,
}: PhoneBindingDialogProps) {
  const { showToast } = useToast()
  const codeInput = useRef<HTMLInputElement>(null)
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [codeRequested, setCodeRequested] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)
  const [binding, setBinding] = useState(false)
  const [error, setError] = useState('')
  const busy = sendingCode || binding

  useEffect(() => {
    if (countdown <= 0) return undefined
    const timer = window.setInterval(() => {
      setCountdown((seconds) => Math.max(0, seconds - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countdown])

  useEffect(() => {
    if (open) return
    setPhone('')
    setCode('')
    setCountdown(0)
    setCodeRequested(false)
    setError('')
  }, [open])

  function changeOpen(nextOpen: boolean) {
    if (busy) return
    onOpenChange(nextOpen)
  }

  async function sendCode() {
    if (!isValidMainlandPhone(phone)) {
      setError('请输入有效的中国大陆手机号')
      return
    }
    setSendingCode(true)
    setError('')
    try {
      const response = await api.post<VerificationCodeResponse>(
        '/user/me/phone-codes',
        { phone },
      )
      setCountdown(response.retry_after)
      setCodeRequested(true)
      showToast({ title: '验证码请求已受理', description: response.message })
      window.requestAnimationFrame(() => codeInput.current?.focus())
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 429) {
        setCountdown(reason.retryAfter ?? 60)
      }
      setError(
        reason instanceof ApiError
          ? reason.message
          : '验证码暂时无法发送，请稍后重试',
      )
    } finally {
      setSendingCode(false)
    }
  }

  async function bindPhone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isValidMainlandPhone(phone)) {
      setError('请输入有效的中国大陆手机号')
      return
    }
    if (!/^\d{6}$/.test(code)) {
      setError('请输入 6 位短信验证码')
      return
    }
    setBinding(true)
    setError('')
    try {
      const nextUser = await api.patch<User>('/user/me/phone', {
        phone,
        phone_code: code,
      })
      onBound(nextUser)
      onOpenChange(false)
      showToast({
        title: '手机号绑定成功',
        description: '现在可以使用手机号密码或短信验证码登录',
      })
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '手机号绑定失败，请稍后重试')
    } finally {
      setBinding(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Content className="phone-binding-dialog" maxWidth="480px">
        <div className="phone-binding-heading">
          <span><DeviceMobile weight="duotone" /></span>
          <div>
            <Dialog.Title className="phone-binding-title">绑定手机号</Dialog.Title>
            <Dialog.Description className="phone-binding-description">
              验证成功后，该号码将成为新的登录方式。
            </Dialog.Description>
          </div>
        </div>

        <form className="phone-binding-form" onSubmit={bindPhone}>
          <label className="field-block">
            <span>手机号</span>
            <TextField.Root
              autoFocus
              type="tel"
              size="3"
              autoComplete="tel"
              required
              placeholder="13800000000"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value)
                setCode('')
                setCountdown(0)
                setCodeRequested(false)
                setError('')
              }}
            />
          </label>
          <label className="field-block">
            <span>短信验证码</span>
            <div className="verification-code-row">
              <TextField.Root
                ref={codeInput}
                size="3"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="[0-9]{6}"
                maxLength={6}
                placeholder="输入 6 位验证码"
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  setError('')
                }}
              />
              <Button
                type="button"
                size="3"
                variant="soft"
                loading={sendingCode}
                disabled={busy || countdown > 0 || !phone.trim()}
                onClick={() => void sendCode()}
              >
                {countdown > 0 ? `${countdown} 秒后重发` : '获取验证码'}
              </Button>
            </div>
          </label>

          <div className="phone-binding-assurance">
            <ShieldCheck weight="duotone" />
            <div>
              <strong>仅用于登录与账号验证</strong>
              <span><CheckCircle weight="fill" /> 绑定后立即生效</span>
            </div>
          </div>
          <p className="phone-binding-dev-hint">
            内测开发阶段，手机验证码统一为 111111。
          </p>
          {error && <InlineError message={error} />}
          <div className="dialog-actions">
            <Button
              type="button"
              variant="soft"
              color="gray"
              disabled={busy}
              onClick={() => changeOpen(false)}
            >
              取消
            </Button>
            <Button
              type="submit"
              loading={binding}
              disabled={sendingCode || !codeRequested || code.length !== 6}
            >
              确认绑定
            </Button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Root>
  )
}

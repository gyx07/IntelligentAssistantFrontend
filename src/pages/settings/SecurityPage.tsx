import { useState, type FormEvent } from 'react'
import { Key, SignOut, Warning } from '@phosphor-icons/react'
import { AlertDialog, Button, Callout, TextField } from '@radix-ui/themes'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { InlineError, Hint } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { api, ApiError, tokenStore } from '../../lib/api'
import type { MessageResponse } from '../../types/api'

export function SecurityPage() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const currentPassword = String(form.get('current_password') || '')
    const newPassword = String(form.get('new_password') || '')
    const confirmation = String(form.get('confirmation') || '')
    if (newPassword !== confirmation) {
      setError('两次输入的新密码不一致')
      return
    }
    setSaving(true)
    setError('')
    try {
      const response = await api.post<MessageResponse>('/user/me/password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setSuccess(response.message)
      tokenStore.clear()
      setTimeout(() => navigate('/login', { replace: true }), 700)
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '密码修改失败')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="page-container settings-page">
      <PageHeader title="账户安全" description="修改登录密码，或让当前账号签发的所有令牌立即失效。" />
      {error && <InlineError message={error} />}
      {success && <Callout.Root color="green"><Callout.Text>{success}</Callout.Text></Callout.Root>}

      <section className="settings-section">
        <div className="settings-section-intro"><Key weight="duotone" /><div><h2>修改密码</h2><p>保存后需要使用新密码重新登录。</p></div></div>
        <form className="settings-form security-form" onSubmit={changePassword}>
          <label className="field-block"><span>当前密码</span><TextField.Root name="current_password" type="password" required autoComplete="current-password" /></label>
          <div className="form-grid">
            <label className="field-block"><span>新密码</span><TextField.Root name="new_password" type="password" required minLength={8} autoComplete="new-password" /></label>
            <label className="field-block"><span>确认新密码</span><TextField.Root name="confirmation" type="password" required minLength={8} autoComplete="new-password" /></label>
          </div>
          <Hint>新密码至少 8 个字符，并且不能与当前密码相同。</Hint>
          <div className="form-actions"><Button type="submit" loading={saving}>更新密码</Button></div>
        </form>
      </section>

      <section className="settings-section danger-section">
        <div className="settings-section-intro"><Warning weight="duotone" /><div><h2>退出全部登录</h2><p>所有设备上的访问令牌和刷新令牌都会立即失效。</p></div></div>
        <div className="danger-action">
          <div><strong>结束全部会话</strong><span>适用于账号可能在陌生设备上登录的情况。</span></div>
          <AlertDialog.Root>
            <AlertDialog.Trigger><Button color="red" variant="soft"><SignOut /> 退出登录</Button></AlertDialog.Trigger>
            <AlertDialog.Content maxWidth="420px">
              <AlertDialog.Title>退出所有设备？</AlertDialog.Title>
              <AlertDialog.Description>确认后，当前浏览器也会返回登录页面。</AlertDialog.Description>
              <div className="dialog-actions">
                <AlertDialog.Cancel><Button variant="soft" color="gray">取消</Button></AlertDialog.Cancel>
                <AlertDialog.Action><Button color="red" onClick={handleLogout}>确认退出</Button></AlertDialog.Action>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Root>
        </div>
      </section>
    </div>
  )
}

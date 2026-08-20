import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, IdentificationCard, MapPin, UserCircle } from '@phosphor-icons/react'
import { Avatar, Button, Select, TextArea, TextField } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '../../components/common/PageHeader'
import { InlineError, ListSkeleton } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import type { User, UserDetail, UserProfile } from '../../types/api'

export function ProfilePage() {
  const queryClient = useQueryClient()
  const { user, syncUser } = useAuth()
  const { showToast } = useToast()
  const avatarInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [gender, setGender] = useState('')

  const profile = useQuery({
    queryKey: ['current-user'],
    queryFn: () => api.get<UserDetail>('/user/me'),
  })
  useEffect(() => setGender(profile.data?.profile?.gender ?? ''), [profile.data])

  const saveMain = useMutation({
    mutationFn: (payload: { username: string; email: string; real_name: string | null }) =>
      api.patch<User>('/user/me', payload),
    onSuccess: (nextUser) => {
      syncUser(nextUser)
      setError('')
      showToast({
        title: '基本资料修改成功',
        description: '用户名、姓名和邮箱已同步更新',
      })
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '基本资料保存失败'),
  })
  const saveExtra = useMutation({
    mutationFn: (payload: Record<string, string | null>) => api.patch<UserProfile>('/user/me/profile', payload),
    onSuccess: () => {
      setError('')
      showToast({
        title: '扩展资料修改成功',
        description: '个人信息已安全保存',
      })
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
      queryClient.invalidateQueries({ queryKey: ['home', 'weather'] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '扩展资料保存失败'),
  })
  const uploadAvatar = useMutation({
    mutationFn: (file: globalThis.File) => {
      const form = new FormData()
      form.append('file', file)
      return api.upload<User>('/user/me/avatar', form)
    },
    onSuccess: (nextUser) => {
      syncUser(nextUser)
      queryClient.setQueryData<UserDetail>(['current-user'], (current) => ({
        ...(current ?? nextUser),
        ...nextUser,
        profile: current?.profile ?? null,
      }))
      setError('')
      showToast({ title: '头像修改成功', description: '新头像已经生效' })
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '头像上传失败'),
  })

  if (profile.isLoading) return <div className="page-container"><ListSkeleton rows={7} /></div>
  const detail = profile.data
  const avatarUrl = detail?.avatar_url || user?.avatar_url || undefined

  function mainSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    saveMain.mutate({
      username: String(form.get('username') || ''),
      email: String(form.get('email') || ''),
      real_name: String(form.get('real_name') || '').trim() || null,
    })
  }

  function extraSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const fields = ['phone', 'birthday', 'company', 'occupation', 'city', 'address', 'bio']
    const payload = Object.fromEntries(fields.map((field) => {
      const value = String(form.get(field) || '').trim()
      return [field, value || null]
    }))
    saveExtra.mutate({ ...payload, gender: gender || null })
  }

  return (
    <div className="page-container settings-page">
      <PageHeader title="个人资料" description="管理账号身份、头像和用于个性化体验的扩展信息。" />
      {error && <InlineError message={error} />}

      <section className="profile-hero">
        <div className="avatar-editor">
          <Avatar
            size="8"
            radius="full"
            src={avatarUrl}
            fallback={(detail?.real_name || detail?.username || '知').slice(0, 2)}
          />
          <Button variant="soft" color="gray" onClick={() => avatarInput.current?.click()} loading={uploadAvatar.isPending}>
            <Camera /> 更换头像
          </Button>
          <input
            hidden
            ref={avatarInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => event.target.files?.[0] && uploadAvatar.mutate(event.target.files[0])}
          />
        </div>
        <div><h2>{detail?.real_name || detail?.username}</h2><p>{detail?.email}</p><span>支持 JPG、PNG、WEBP，最大 2 MB</span></div>
      </section>

      <section className="settings-section">
        <div className="settings-section-intro"><IdentificationCard weight="duotone" /><div><h2>基本资料</h2><p>登录标识和常用身份信息。</p></div></div>
        <form className="settings-form" onSubmit={mainSubmit}>
          <div className="form-grid">
            <label className="field-block"><span>用户名</span><TextField.Root name="username" defaultValue={detail?.username} required minLength={1} maxLength={50} /></label>
            <label className="field-block"><span>真实姓名</span><TextField.Root name="real_name" defaultValue={detail?.real_name ?? ''} maxLength={100} /></label>
          </div>
          <label className="field-block"><span>邮箱</span><TextField.Root name="email" type="email" defaultValue={detail?.email} required /></label>
          <div className="form-actions"><Button type="submit" loading={saveMain.isPending}>保存基本资料</Button></div>
        </form>
      </section>

      <section className="settings-section">
        <div className="settings-section-intro"><MapPin weight="duotone" /><div><h2>扩展资料</h2><p>这些信息只在个人资料场景中读取。</p></div></div>
        <form className="settings-form" onSubmit={extraSubmit}>
          <div className="form-grid">
            <label className="field-block"><span>手机号</span><TextField.Root name="phone" defaultValue={detail?.profile?.phone ?? ''} maxLength={32} /></label>
            <label className="field-block"><span>性别</span>
              <Select.Root value={gender || 'unset'} onValueChange={(value) => setGender(value === 'unset' ? '' : value)}>
                <Select.Trigger placeholder="请选择" />
                <Select.Content><Select.Item value="unset">不填写</Select.Item><Select.Item value="男">男</Select.Item><Select.Item value="女">女</Select.Item><Select.Item value="其他">其他</Select.Item></Select.Content>
              </Select.Root>
            </label>
            <label className="field-block"><span>生日</span><TextField.Root name="birthday" type="date" defaultValue={detail?.profile?.birthday ?? ''} /></label>
            <label className="field-block"><span>公司</span><TextField.Root name="company" defaultValue={detail?.profile?.company ?? ''} maxLength={150} /></label>
            <label className="field-block"><span>职业</span><TextField.Root name="occupation" defaultValue={detail?.profile?.occupation ?? ''} maxLength={100} /></label>
            <label className="field-block"><span>城市</span><TextField.Root name="city" defaultValue={detail?.profile?.city ?? ''} maxLength={100} /></label>
          </div>
          <label className="field-block"><span>详细地址</span><TextField.Root name="address" defaultValue={detail?.profile?.address ?? ''} maxLength={500} /></label>
          <label className="field-block"><span>个人简介</span><TextArea name="bio" defaultValue={detail?.profile?.bio ?? ''} maxLength={2000} resize="vertical" rows={4} /></label>
          <div className="form-actions"><Button type="submit" loading={saveExtra.isPending}>保存扩展资料</Button></div>
        </form>
      </section>
      <div className="profile-end-mark"><UserCircle weight="duotone" /> 资料仅用于当前系统</div>
    </div>
  )
}

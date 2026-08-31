import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Camera,
  CheckCircle,
  DeviceMobile,
  EnvelopeSimple,
  IdentificationCard,
  MapPin,
  ShieldCheck,
  UserCircle,
} from '@phosphor-icons/react'
import { Avatar, Button, Select, TextArea, TextField } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ConfirmActionDialog } from '../../components/common/ConfirmActionDialog'
import { PageHeader } from '../../components/common/PageHeader'
import { PageSuccessMoment, usePageSuccessMoment } from '../../components/common/PageSuccessMoment'
import { InlineError, ListSkeleton } from '../../components/common/States'
import { PhoneBindingDialog } from '../../components/settings/PhoneBindingDialog'
import {
  ProfileChangeSummary,
  type ProfileFieldChange,
} from '../../components/settings/ProfileChangeSummary'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import { submitFormOnEnter } from '../../lib/formKeyboard'
import {
  GENDER_OPTIONS,
  getGenderLabel,
  normalizeGender,
  type GenderValue,
} from '../../lib/gender'
import { maskPhoneNumber } from '../../lib/phone'
import type { User, UserDetail, UserProfile } from '../../types/api'

interface MainProfilePayload {
  display_name: string
  real_name: string | null
}

interface ExtraProfilePayload {
  gender: GenderValue | null
  birthday: string | null
  company: string | null
  occupation: string | null
  city: string | null
  address: string | null
  bio: string | null
}

interface PendingProfileChange<TPayload> {
  payload: TPayload
  changes: ProfileFieldChange[]
}

type SavedSection = 'main' | 'extra'

function profileChange(
  label: string,
  before: string | null | undefined,
  after: string | null,
): ProfileFieldChange | null {
  const previousValue = before ?? ''
  const nextValue = after ?? ''
  if (previousValue === nextValue) return null
  return {
    label,
    before: previousValue || '未填写',
    after: nextValue || '未填写',
  }
}

function isProfileChange(change: ProfileFieldChange | null): change is ProfileFieldChange {
  return change !== null
}

function genderProfileChange(
  before: string | null | undefined,
  after: GenderValue | null,
): ProfileFieldChange | null {
  const previousValue = normalizeGender(before)
  if (previousValue === after) return null
  return {
    label: '性别',
    before: getGenderLabel(previousValue),
    after: getGenderLabel(after),
  }
}

function optionalFormValue(form: FormData, field: string) {
  return String(form.get(field) || '').trim() || null
}

export function ProfilePage() {
  const queryClient = useQueryClient()
  const { user, syncUser } = useAuth()
  const { showToast } = useToast()
  const { moment, showSuccessMoment, dismissSuccessMoment } = usePageSuccessMoment()
  const avatarInput = useRef<HTMLInputElement>(null)
  const successTimer = useRef<number | null>(null)
  const [error, setError] = useState('')
  const [genderDraft, setGenderDraft] = useState<GenderValue | null>(null)
  const [genderTouched, setGenderTouched] = useState(false)
  const [phoneBindingOpen, setPhoneBindingOpen] = useState(false)
  const [pendingMain, setPendingMain] = useState<PendingProfileChange<MainProfilePayload> | null>(null)
  const [pendingExtra, setPendingExtra] = useState<PendingProfileChange<ExtraProfilePayload> | null>(null)
  const [savedSection, setSavedSection] = useState<SavedSection | null>(null)

  const profile = useQuery({
    queryKey: ['current-user'],
    queryFn: () => api.get<UserDetail>('/user/me'),
  })
  useEffect(() => () => {
    if (successTimer.current !== null) window.clearTimeout(successTimer.current)
  }, [])

  const saveMain = useMutation({
    mutationFn: (payload: MainProfilePayload) =>
      api.patch<User>('/user/me', payload),
    onSuccess: (nextUser) => {
      syncUser(nextUser)
      queryClient.setQueryData<UserDetail>(['current-user'], (current) => ({
        ...(current ?? nextUser),
        ...nextUser,
        profile: current?.profile ?? null,
      }))
      setPendingMain(null)
      setError('')
      markSaveSucceeded('main')
      showSuccessMoment('基本资料已更新', '用户名和姓名已经同步到当前账号')
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '基本资料保存失败'),
  })
  const saveExtra = useMutation({
    mutationFn: (payload: ExtraProfilePayload) => api.patch<UserProfile>('/user/me/profile', payload),
    onSuccess: (nextProfile) => {
      queryClient.setQueryData<UserDetail>(['current-user'], (current) => (
        current ? { ...current, profile: nextProfile } : current
      ))
      setGenderDraft(normalizeGender(nextProfile.gender))
      setGenderTouched(false)
      setPendingExtra(null)
      setError('')
      markSaveSucceeded('extra')
      showSuccessMoment('扩展资料已更新', '新的个人信息已经保存并立即生效')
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
      showSuccessMoment('头像已更新', '新的头像已经在当前账号中生效')
      queryClient.invalidateQueries({ queryKey: ['current-user'] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '头像上传失败'),
  })

  if (profile.isLoading) return <div className="page-container"><ListSkeleton rows={7} /></div>
  const detail = profile.data
  const avatarUrl = detail?.avatar_url || user?.avatar_url || undefined
  const primaryIdentifier = detail?.email
    ?? (detail?.phone ? maskPhoneNumber(detail.phone) : '尚未设置登录方式')
  const storedGender = normalizeGender(detail?.profile?.gender)
  const selectedGender = genderTouched ? normalizeGender(genderDraft) : storedGender

  function clearSaveSuccess() {
    if (successTimer.current !== null) {
      window.clearTimeout(successTimer.current)
      successTimer.current = null
    }
    setSavedSection(null)
  }

  function markSaveSucceeded(section: SavedSection) {
    clearSaveSuccess()
    setSavedSection(section)
    successTimer.current = window.setTimeout(() => {
      setSavedSection(null)
      successTimer.current = null
    }, 2200)
  }

  function mainSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload: MainProfilePayload = {
      display_name: String(form.get('display_name') || ''),
      real_name: String(form.get('real_name') || '').trim() || null,
    }
    const changes = [
      profileChange('用户名', detail?.display_name, payload.display_name),
      profileChange('真实姓名', detail?.real_name, payload.real_name),
    ].filter(isProfileChange)

    setError('')
    clearSaveSuccess()
    if (changes.length === 0) {
      showToast({ title: '没有需要保存的修改', description: '基本资料已经是最新状态' })
      return
    }
    setPendingMain({ payload, changes })
  }

  function extraSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const payload: ExtraProfilePayload = {
      gender: selectedGender,
      birthday: optionalFormValue(form, 'birthday'),
      company: optionalFormValue(form, 'company'),
      occupation: optionalFormValue(form, 'occupation'),
      city: optionalFormValue(form, 'city'),
      address: optionalFormValue(form, 'address'),
      bio: optionalFormValue(form, 'bio'),
    }
    const currentProfile = detail?.profile
    const changes = [
      genderProfileChange(currentProfile?.gender, payload.gender),
      profileChange('生日', currentProfile?.birthday, payload.birthday),
      profileChange('公司', currentProfile?.company, payload.company),
      profileChange('职业', currentProfile?.occupation, payload.occupation),
      profileChange('城市', currentProfile?.city, payload.city),
      profileChange('详细地址', currentProfile?.address, payload.address),
      profileChange('个人简介', currentProfile?.bio, payload.bio),
    ].filter(isProfileChange)

    setError('')
    clearSaveSuccess()
    if (changes.length === 0) {
      setGenderTouched(false)
      showToast({ title: '没有需要保存的修改', description: '扩展资料已经是最新状态' })
      return
    }
    setPendingExtra({ payload, changes })
  }

  function confirmMainSave() {
    if (pendingMain) saveMain.mutate(pendingMain.payload)
  }

  function confirmExtraSave() {
    if (pendingExtra) saveExtra.mutate(pendingExtra.payload)
  }

  function handlePhoneBound(nextUser: User) {
    syncUser(nextUser)
    queryClient.setQueryData<UserDetail>(['current-user'], (current) => ({
      ...(current ?? nextUser),
      ...nextUser,
      profile: current?.profile ?? null,
    }))
    setError('')
    showSuccessMoment('手机号绑定成功', '现在可以使用手机号密码或短信验证码登录')
  }

  return (
    <div className="page-container settings-page">
      <PageHeader eyebrow="ACCOUNT PROFILE" title="个人资料" description="管理账号身份、头像和用于个性化体验的扩展信息。" />
      {error && <InlineError message={error} />}

      <section className="profile-hero">
        <div className="avatar-editor">
          <Avatar
            size="8"
            radius="full"
            src={avatarUrl}
            fallback={(detail?.real_name || detail?.display_name || '知').slice(0, 2)}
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
        <div className="profile-identity-copy">
          <h2>{detail?.real_name || detail?.display_name}</h2>
          <p>{primaryIdentifier}</p>
          <div className="profile-identity-meta">
            <span>{detail?.display_name}</span>
            <span>{detail?.role === 'super_admin' ? '超级管理员' : detail?.role === 'admin' ? '管理员' : '普通用户'}</span>
            <span className={detail?.status === 'active' ? 'active' : 'blocked'}><CheckCircle weight="fill" />{detail?.status === 'active' ? '账号正常' : '账号已禁用'}</span>
          </div>
          <small>支持 JPG、PNG、WEBP，最大 2 MB</small>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-intro"><IdentificationCard weight="duotone" /><div><h2>基本资料</h2><p>用户名用于系统展示，真实姓名只在个人资料场景中使用。</p></div></div>
        <form className="settings-form" onSubmit={mainSubmit} onKeyDown={submitFormOnEnter}>
          <div className="form-grid">
            <label className="field-block"><span>用户名</span><TextField.Root name="display_name" defaultValue={detail?.display_name} required minLength={1} maxLength={50} /></label>
            <label className="field-block"><span>真实姓名</span><TextField.Root name="real_name" defaultValue={detail?.real_name ?? ''} maxLength={100} /></label>
          </div>
          <div className="form-actions">
            <Button
              type="submit"
              className={`profile-save-button${savedSection === 'main' ? ' is-saved' : ''}`}
              color={savedSection === 'main' ? 'green' : undefined}
              variant={savedSection === 'main' ? 'soft' : 'solid'}
              loading={saveMain.isPending}
              aria-live="polite"
            >
              {savedSection === 'main' ? <><CheckCircle weight="fill" />修改成功</> : '保存基本资料'}
            </Button>
          </div>
        </form>
      </section>

      <section className="settings-section account-access-section">
        <div className="settings-section-intro"><ShieldCheck weight="duotone" /><div><h2>登录方式</h2><p>登录凭据独立于个人资料管理，新增方式需要先完成验证。</p></div></div>
        <div className="account-binding-list" aria-label="登录方式绑定状态">
          {detail?.email && (
            <div className="account-binding-row">
              <span className="account-binding-icon"><EnvelopeSimple weight="duotone" /></span>
              <div className="account-binding-copy">
                <strong>邮箱</strong>
                <p>{detail.email}</p>
                <small>可使用邮箱和密码登录</small>
              </div>
              <div className="account-binding-action">
                <span className={detail.email_verified_at ? 'account-binding-status verified' : 'account-binding-status'}>
                  {detail.email_verified_at && <CheckCircle weight="fill" />}
                  {detail.email_verified_at ? '已验证' : '待验证'}
                </span>
              </div>
            </div>
          )}
          <div className="account-binding-row">
            <span className="account-binding-icon"><DeviceMobile weight="duotone" /></span>
            <div className="account-binding-copy">
              <strong>手机号</strong>
              <p>{detail?.phone ? maskPhoneNumber(detail.phone) : '尚未绑定手机号'}</p>
              <small>{detail?.phone ? '可使用手机号密码或短信验证码登录' : '绑定后可增加密码登录和短信免密登录方式'}</small>
            </div>
            <div className="account-binding-action">
              {detail?.phone ? (
                <span className="account-binding-status verified"><CheckCircle weight="fill" />已验证</span>
              ) : (
                <Button type="button" variant="soft" onClick={() => setPhoneBindingOpen(true)}>
                  <DeviceMobile /> 绑定手机号
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-intro"><MapPin weight="duotone" /><div><h2>扩展资料</h2><p>这些信息只在个人资料场景中读取。</p></div></div>
        <form className="settings-form" onSubmit={extraSubmit} onKeyDown={submitFormOnEnter}>
          <div className="form-grid">
            <label className="field-block"><span>性别</span>
              <Select.Root
                value={selectedGender ?? 'unset'}
                onValueChange={(value) => {
                  setGenderDraft(value === 'unset' ? null : normalizeGender(value))
                  setGenderTouched(true)
                }}
              >
                <Select.Trigger placeholder="请选择" />
                <Select.Content>
                  <Select.Item value="unset">不填写</Select.Item>
                  {GENDER_OPTIONS.map((option) => (
                    <Select.Item key={option.value} value={option.value}>{option.label}</Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
            </label>
            <label className="field-block"><span>生日</span><TextField.Root name="birthday" type="date" defaultValue={detail?.profile?.birthday ?? ''} /></label>
            <label className="field-block"><span>公司</span><TextField.Root name="company" defaultValue={detail?.profile?.company ?? ''} maxLength={150} /></label>
            <label className="field-block"><span>职业</span><TextField.Root name="occupation" defaultValue={detail?.profile?.occupation ?? ''} maxLength={100} /></label>
            <label className="field-block"><span>城市</span><TextField.Root name="city" defaultValue={detail?.profile?.city ?? ''} maxLength={100} /></label>
          </div>
          <label className="field-block"><span>详细地址</span><TextField.Root name="address" defaultValue={detail?.profile?.address ?? ''} maxLength={500} /></label>
          <label className="field-block"><span>个人简介</span><TextArea name="bio" defaultValue={detail?.profile?.bio ?? ''} maxLength={2000} resize="vertical" rows={4} /></label>
          <div className="form-actions">
            <Button
              type="submit"
              className={`profile-save-button${savedSection === 'extra' ? ' is-saved' : ''}`}
              color={savedSection === 'extra' ? 'green' : undefined}
              variant={savedSection === 'extra' ? 'soft' : 'solid'}
              loading={saveExtra.isPending}
              aria-live="polite"
            >
              {savedSection === 'extra' ? <><CheckCircle weight="fill" />修改成功</> : '保存扩展资料'}
            </Button>
          </div>
        </form>
      </section>
      <div className="profile-end-mark"><UserCircle weight="duotone" /> 资料仅用于当前系统</div>

      <ConfirmActionDialog
        open={Boolean(pendingMain)}
        title="确认保存基本资料？"
        description="请核对本次修改，确认后新的资料会立即用于系统展示。"
        confirmLabel="确认保存"
        loading={saveMain.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setPendingMain(null)
            setError('')
          }
        }}
        onConfirm={confirmMainSave}
      >
        {pendingMain && <ProfileChangeSummary changes={pendingMain.changes} />}
        {error && <InlineError message={error} />}
      </ConfirmActionDialog>

      <ConfirmActionDialog
        open={Boolean(pendingExtra)}
        title="确认保存扩展资料？"
        description="请核对本次修改，确认后会立即更新个人资料。"
        confirmLabel="确认保存"
        loading={saveExtra.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setPendingExtra(null)
            setError('')
          }
        }}
        onConfirm={confirmExtraSave}
      >
        {pendingExtra && <ProfileChangeSummary changes={pendingExtra.changes} />}
        {error && <InlineError message={error} />}
      </ConfirmActionDialog>

      <PhoneBindingDialog
        open={phoneBindingOpen}
        onOpenChange={setPhoneBindingOpen}
        onBound={handlePhoneBound}
      />
      <PageSuccessMoment
        moment={moment}
        onDismiss={dismissSuccessMoment}
      />
    </div>
  )
}

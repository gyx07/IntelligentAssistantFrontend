import { useState, type FormEvent } from 'react'
import {
  Buildings,
  CalendarBlank,
  CaretDown,
  EnvelopeSimple,
  Eye,
  IdentificationBadge,
  MagnifyingGlass,
  MapPin,
  Phone,
  ShieldCheck,
  UserMinus,
  UserPlus,
  UsersThree,
} from '@phosphor-icons/react'
import {
  Avatar,
  Badge,
  Button,
  Dialog,
  DropdownMenu,
  Select,
  TextField,
} from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '../../components/common/PageHeader'
import { EmptyState, InlineError, ListSkeleton } from '../../components/common/States'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import type {
  User,
  UserDetail,
  UserListResponse,
  UserRole,
  UserStatus,
} from '../../types/api'

const PAGE_SIZE = 20
type RoleFilter = 'all' | UserRole
type CreateAccountForm = {
  username: string
  email: string
  realName: string
  password: string
  confirmPassword: string
  role: Exclude<UserRole, 'super_admin'>
}

const EMPTY_CREATE_FORM: CreateAccountForm = {
  username: '',
  email: '',
  realName: '',
  password: '',
  confirmPassword: '',
  role: 'user',
}

const ROLE_LEVEL: Record<UserRole, number> = {
  user: 0,
  admin: 1,
  super_admin: 2,
}

function roleLabel(role: UserRole) {
  if (role === 'super_admin') return '超级管理员'
  if (role === 'admin') return '管理员'
  return '普通用户'
}

function canManageRole(actorRole: UserRole, targetRole: UserRole) {
  return ROLE_LEVEL[actorRole] > ROLE_LEVEL[targetRole]
}

function RoleBadge({ role }: { role: UserRole }) {
  if (role === 'user') return <span className="muted-text">普通用户</span>
  return (
    <Badge color="jade" variant={role === 'super_admin' ? 'solid' : 'soft'}>
      <ShieldCheck />{roleLabel(role)}
    </Badge>
  )
}

function displayDate(value: string) {
  return new Date(value).toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
}

function profileValue(value?: string | null) {
  return value || '未填写'
}

export function UsersPage() {
  const queryClient = useQueryClient()
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<'all' | UserStatus>('all')
  const [role, setRole] = useState<RoleFilter>('all')
  const [keywordDraft, setKeywordDraft] = useState('')
  const [keyword, setKeyword] = useState('')
  const [registeredFrom, setRegisteredFrom] = useState('')
  const [registeredTo, setRegisteredTo] = useState('')
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreateAccountForm>(EMPTY_CREATE_FORM)
  const [createError, setCreateError] = useState('')
  const [roleTarget, setRoleTarget] = useState<User | null>(null)
  const [nextRole, setNextRole] = useState<Exclude<UserRole, 'super_admin'>>('user')
  const [roleError, setRoleError] = useState('')

  const users = useQuery({
    queryKey: ['users', page, status, role, keyword, registeredFrom, registeredTo],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) })
      if (status !== 'all') params.set('status', status)
      if (role !== 'all') params.set('role', role)
      if (keyword) params.set('keyword', keyword)
      if (registeredFrom) params.set('registered_from', registeredFrom)
      if (registeredTo) params.set('registered_to', registeredTo)
      return api.get<UserListResponse>(`/admin/users?${params.toString()}`)
    },
  })
  const userDetail = useQuery({
    queryKey: ['user-detail', selectedUserId],
    queryFn: () => api.get<UserDetail>(`/admin/users/${selectedUserId}`),
    enabled: Boolean(selectedUserId),
  })
  const updateStatus = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: UserStatus }) =>
      api.patch<User>(`/admin/users/${id}/status`, { status: nextStatus }),
    onSuccess: (nextUser) => {
      setError('')
      showToast({
        title: nextUser.status === 'active' ? '用户已启用' : '用户已禁用',
        description: `${nextUser.real_name || nextUser.username} 的账号状态已更新`,
      })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['user-detail', nextUser.id] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '用户状态修改失败'),
  })
  const createAccount = useMutation({
    mutationFn: (payload: {
      username: string
      email: string
      real_name?: string
      password: string
      role: Exclude<UserRole, 'super_admin'>
    }) => api.post<User>('/admin/users', payload),
    onSuccess: (createdUser) => {
      setCreateError('')
      setCreateOpen(false)
      setCreateForm(EMPTY_CREATE_FORM)
      setPage(1)
      showToast({
        title: `${roleLabel(createdUser.role)}创建成功`,
        description: `${createdUser.real_name || createdUser.username} 现在可以使用新账号登录`,
      })
      queryClient.invalidateQueries({ queryKey: ['users'] })
    },
    onError: (reason) => {
      setCreateError(reason instanceof ApiError ? reason.message : '账号创建失败，请稍后重试')
    },
  })
  const updateRole = useMutation({
    mutationFn: ({ id, role: targetRole }: {
      id: string
      role: Exclude<UserRole, 'super_admin'>
    }) => api.patch<User>(`/admin/users/${id}/role`, { role: targetRole }),
    onSuccess: (nextUser) => {
      setRoleError('')
      setRoleTarget(null)
      showToast({
        title: '角色修改成功',
        description: `${nextUser.real_name || nextUser.username} 现在是${roleLabel(nextUser.role)}，需要重新登录`,
      })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['user-detail', nextUser.id] })
    },
    onError: (reason) => {
      setRoleError(reason instanceof ApiError ? reason.message : '角色修改失败，请稍后重试')
    },
  })

  const totalPages = Math.max(1, Math.ceil((users.data?.total ?? 0) / PAGE_SIZE))
  const hasFilters = Boolean(
    keyword || status !== 'all' || role !== 'all' || registeredFrom || registeredTo,
  )

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setKeyword(keywordDraft.trim())
    setPage(1)
  }

  function resetFilters() {
    setKeywordDraft('')
    setKeyword('')
    setStatus('all')
    setRole('all')
    setRegisteredFrom('')
    setRegisteredTo('')
    setPage(1)
  }

  function updateCreateField<Key extends keyof CreateAccountForm>(
    field: Key,
    value: CreateAccountForm[Key],
  ) {
    setCreateForm((current) => ({ ...current, [field]: value }))
    if (createError) setCreateError('')
  }

  function submitCreateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (createForm.password.length < 8) {
      setCreateError('初始密码至少需要 8 个字符')
      return
    }
    if (createForm.password !== createForm.confirmPassword) {
      setCreateError('两次输入的密码不一致')
      return
    }
    createAccount.mutate({
      username: createForm.username.trim(),
      email: createForm.email.trim(),
      real_name: createForm.realName.trim() || undefined,
      password: createForm.password,
      role: createForm.role,
    })
  }

  function changeCreateDialog(open: boolean) {
    if (createAccount.isPending) return
    setCreateOpen(open)
    if (!open) {
      setCreateError('')
      setCreateForm(EMPTY_CREATE_FORM)
    }
  }

  function openRoleDialog(user: User) {
    setRoleTarget(user)
    setNextRole(user.role === 'admin' ? 'admin' : 'user')
    setRoleError('')
  }

  function changeRoleDialog(open: boolean) {
    if (updateRole.isPending) return
    if (!open) {
      setRoleTarget(null)
      setRoleError('')
    }
  }

  const detail = userDetail.data

  return (
    <div className="page-container users-page">
      <PageHeader
        title="用户管理"
        description="查询注册用户、创建账号、查看个人资料并管理账号访问状态。"
        action={(
          <Button onClick={() => setCreateOpen(true)}>
            <UserPlus />添加账号
          </Button>
        )}
      />

      <form className="user-filter-panel" onSubmit={applySearch}>
        <label className="field-block user-search-field">
          <span>用户搜索</span>
          <TextField.Root
            placeholder="姓名、用户名或邮箱"
            value={keywordDraft}
            onChange={(event) => setKeywordDraft(event.target.value)}
          >
            <TextField.Slot><MagnifyingGlass /></TextField.Slot>
          </TextField.Root>
        </label>
        <label className="field-block">
          <span>角色</span>
          <Select.Root value={role} onValueChange={(value) => { setRole(value as RoleFilter); setPage(1) }}>
            <Select.Trigger aria-label="用户角色" />
            <Select.Content position="popper" sideOffset={6}>
              <Select.Item value="all">全部角色</Select.Item>
              <Select.Item value="super_admin">超级管理员</Select.Item>
              <Select.Item value="admin">管理员</Select.Item>
              <Select.Item value="user">普通用户</Select.Item>
            </Select.Content>
          </Select.Root>
        </label>
        <label className="field-block">
          <span>账号状态</span>
          <Select.Root value={status} onValueChange={(value) => { setStatus(value as typeof status); setPage(1) }}>
            <Select.Trigger aria-label="账号状态" />
            <Select.Content position="popper" sideOffset={6}>
              <Select.Item value="all">全部状态</Select.Item>
              <Select.Item value="active">正常</Select.Item>
              <Select.Item value="blocked">已禁用</Select.Item>
            </Select.Content>
          </Select.Root>
        </label>
        <label className="field-block">
          <span>注册开始日期</span>
          <TextField.Root
            type="date"
            value={registeredFrom}
            max={registeredTo || undefined}
            onChange={(event) => { setRegisteredFrom(event.target.value); setPage(1) }}
          />
        </label>
        <label className="field-block">
          <span>注册结束日期</span>
          <TextField.Root
            type="date"
            value={registeredTo}
            min={registeredFrom || undefined}
            onChange={(event) => { setRegisteredTo(event.target.value); setPage(1) }}
          />
        </label>
        <div className="user-filter-actions">
          {hasFilters && <Button type="button" variant="soft" color="gray" onClick={resetFilters}>清除筛选</Button>}
          <Button type="submit" loading={users.isFetching}><MagnifyingGlass /> 查询</Button>
        </div>
      </form>

      {error && <InlineError message={error} />}
      {users.isError && <InlineError message="用户列表加载失败，请稍后重试。" />}
      <section className="content-section user-section">
        <div className="section-heading">
          <div><h2>用户列表</h2><p>搜索和筛选会应用到全部用户</p></div>
          <span>共 {users.data?.total ?? 0} 位用户</span>
        </div>
        {users.isLoading ? <ListSkeleton rows={6} /> : (users.data?.users.length ?? 0) === 0 ? (
          <EmptyState
            icon={<UsersThree weight="duotone" />}
            title="没有符合条件的用户"
            description="调整搜索词、角色、状态或注册日期后再试。"
          />
        ) : (
          <div className="user-table-wrap">
            <table className="user-table">
              <thead><tr><th>用户</th><th>角色</th><th>状态</th><th>注册时间</th><th className="table-action-heading">操作</th></tr></thead>
              <tbody>
                {users.data?.users.map((user) => {
                  const canEditRole = currentUser?.role === 'super_admin'
                    && user.role !== 'super_admin'
                  const canUpdateStatus = Boolean(
                    currentUser && canManageRole(currentUser.role, user.role),
                  )
                  const hasManagementActions = canEditRole || canUpdateStatus
                  const statusPending = updateStatus.isPending
                    && updateStatus.variables?.id === user.id

                  return (
                    <tr key={user.id}>
                      <td><div className="user-cell"><Avatar src={user.avatar_url || undefined} fallback={(user.real_name || user.username).slice(0, 2)} radius="full" /><div><strong>{user.real_name || user.username}</strong><span>{user.email}<br />@{user.username}</span></div></div></td>
                      <td><RoleBadge role={user.role} /></td>
                      <td><Badge color={user.status === 'active' ? 'green' : 'red'} variant="soft">{user.status === 'active' ? '正常' : '已禁用'}</Badge></td>
                      <td className="muted-text">{displayDate(user.created_at)}</td>
                      <td className="table-action">
                        <div className="table-action-group">
                          <Button size="1" variant="ghost" color="gray" onClick={() => setSelectedUserId(user.id)}>
                            <Eye /> 查看资料
                          </Button>
                          {hasManagementActions && (
                            <DropdownMenu.Root>
                              <DropdownMenu.Trigger>
                                <Button
                                  className="table-manage-trigger"
                                  size="1"
                                  variant="soft"
                                  color="gray"
                                  loading={statusPending}
                                  aria-label={`管理${user.real_name || user.username}`}
                                >
                                  管理 <CaretDown />
                                </Button>
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Content
                                className="user-action-menu"
                                align="end"
                                sideOffset={6}
                              >
                                {canEditRole && (
                                  <DropdownMenu.Item onSelect={() => openRoleDialog(user)}>
                                    <ShieldCheck /> 修改角色
                                  </DropdownMenu.Item>
                                )}
                                {canEditRole && canUpdateStatus && <DropdownMenu.Separator />}
                                {canUpdateStatus && (
                                  <DropdownMenu.Item
                                    color={user.status === 'active' ? 'red' : 'green'}
                                    onSelect={() => updateStatus.mutate({
                                      id: user.id,
                                      nextStatus: user.status === 'active' ? 'blocked' : 'active',
                                    })}
                                  >
                                    {user.status === 'active' ? <UserMinus /> : <UserPlus />}
                                    {user.status === 'active' ? '禁用账号' : '启用账号'}
                                  </DropdownMenu.Item>
                                )}
                              </DropdownMenu.Content>
                            </DropdownMenu.Root>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="pagination">
          <Button variant="soft" color="gray" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>上一页</Button>
          <span>第 {page} / {totalPages} 页</span>
          <Button variant="soft" color="gray" disabled={page >= totalPages} onClick={() => setPage((value) => value + 1)}>下一页</Button>
        </div>
      </section>

      <Dialog.Root open={createOpen} onOpenChange={changeCreateDialog}>
        <Dialog.Content className="user-create-dialog" maxWidth="620px">
          <Dialog.Title>添加账号</Dialog.Title>
          <Dialog.Description>
            创建后账号立即生效，请通过安全方式将初始密码交给使用者。
          </Dialog.Description>
          <form className="user-create-form" onSubmit={submitCreateAccount}>
            <div className="user-create-grid">
              <label className="field-block">
                <span>用户名</span>
                <TextField.Root
                  required
                  minLength={1}
                  maxLength={50}
                  autoComplete="off"
                  placeholder="用于登录，例如 zhangsan"
                  value={createForm.username}
                  onChange={(event) => updateCreateField('username', event.target.value)}
                />
              </label>
              <label className="field-block">
                <span>真实姓名</span>
                <TextField.Root
                  maxLength={100}
                  autoComplete="off"
                  placeholder="选填"
                  value={createForm.realName}
                  onChange={(event) => updateCreateField('realName', event.target.value)}
                />
              </label>
              <label className="field-block user-create-wide-field">
                <span>邮箱</span>
                <TextField.Root
                  required
                  type="email"
                  maxLength={254}
                  autoComplete="off"
                  placeholder="name@example.com"
                  value={createForm.email}
                  onChange={(event) => updateCreateField('email', event.target.value)}
                >
                  <TextField.Slot><EnvelopeSimple /></TextField.Slot>
                </TextField.Root>
              </label>
              <label className="field-block">
                <span>初始密码</span>
                <TextField.Root
                  required
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="至少 8 个字符"
                  value={createForm.password}
                  onChange={(event) => updateCreateField('password', event.target.value)}
                />
              </label>
              <label className="field-block">
                <span>确认密码</span>
                <TextField.Root
                  required
                  type="password"
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="再次输入初始密码"
                  value={createForm.confirmPassword}
                  onChange={(event) => updateCreateField('confirmPassword', event.target.value)}
                />
              </label>
              <label className="field-block user-create-wide-field">
                <span>账号角色</span>
                <Select.Root
                  value={createForm.role}
                  onValueChange={(value) => updateCreateField(
                    'role',
                    value as CreateAccountForm['role'],
                  )}
                >
                  <Select.Trigger aria-label="新账号角色" />
                  <Select.Content position="popper" sideOffset={6}>
                    <Select.Item value="user">普通用户</Select.Item>
                    {currentUser?.role === 'super_admin' && (
                      <Select.Item value="admin">管理员</Select.Item>
                    )}
                  </Select.Content>
                </Select.Root>
                <small className="field-helper">
                  {currentUser?.role === 'super_admin'
                    ? '你可以创建普通用户或管理员，超级管理员只能通过初始化脚本设置。'
                    : '管理员只能创建普通用户。'}
                </small>
              </label>
            </div>
            {createError && <InlineError message={createError} />}
            <div className="dialog-actions">
              <Dialog.Close>
                <Button type="button" variant="soft" color="gray" disabled={createAccount.isPending}>
                  取消
                </Button>
              </Dialog.Close>
              <Button type="submit" loading={createAccount.isPending}>
                <UserPlus />创建{roleLabel(createForm.role)}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Root>

      <Dialog.Root open={Boolean(roleTarget)} onOpenChange={changeRoleDialog}>
        <Dialog.Content className="user-role-dialog" maxWidth="500px">
          <Dialog.Title>修改账号角色</Dialog.Title>
          <Dialog.Description>
            调整 {roleTarget?.real_name || roleTarget?.username} 的系统权限。
          </Dialog.Description>
          <div className="user-role-form">
            <label className="field-block">
              <span>账号角色</span>
              <Select.Root
                value={nextRole}
                onValueChange={(value) => {
                  setNextRole(value as Exclude<UserRole, 'super_admin'>)
                  setRoleError('')
                }}
              >
                <Select.Trigger aria-label="修改账号角色" />
                <Select.Content position="popper" sideOffset={6}>
                  <Select.Item value="user">普通用户</Select.Item>
                  <Select.Item value="admin">管理员</Select.Item>
                </Select.Content>
              </Select.Root>
            </label>
            <p className="user-role-notice">
              {nextRole === 'admin'
                ? '管理员可以管理知识库、创建普通用户并管理普通用户状态。'
                : '改为普通用户后将失去管理权限。角色修改会使该账号现有登录立即失效。'}
            </p>
            {roleError && <InlineError message={roleError} />}
            <div className="dialog-actions">
              <Dialog.Close>
                <Button type="button" variant="soft" color="gray" disabled={updateRole.isPending}>
                  取消
                </Button>
              </Dialog.Close>
              <Button
                type="button"
                loading={updateRole.isPending}
                disabled={!roleTarget || roleTarget.role === nextRole}
                onClick={() => roleTarget && updateRole.mutate({ id: roleTarget.id, role: nextRole })}
              >
                <ShieldCheck />确认修改
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Root>

      <Dialog.Root open={Boolean(selectedUserId)} onOpenChange={(open) => { if (!open) setSelectedUserId(null) }}>
        <Dialog.Content className="user-detail-dialog" maxWidth="680px">
          <Dialog.Title>用户个人资料</Dialog.Title>
          <Dialog.Description>查看该用户的账号身份和个人扩展信息。</Dialog.Description>
          {userDetail.isLoading ? <ListSkeleton rows={5} /> : userDetail.isError ? (
            <InlineError message="用户资料加载失败，请稍后重试。" />
          ) : detail && (
            <div className="user-detail-content">
              <div className="user-detail-identity">
                <Avatar size="6" radius="full" src={detail.avatar_url || undefined} fallback={(detail.real_name || detail.username).slice(0, 2)} />
                <div>
                  <h3>{detail.real_name || detail.username}</h3>
                  <p>@{detail.username}</p>
                  <div>
                    {detail.role === 'user' ? (
                      <Badge color="gray" variant="soft">
                        <IdentificationBadge />普通用户
                      </Badge>
                    ) : <RoleBadge role={detail.role} />}
                    <Badge color={detail.status === 'active' ? 'green' : 'red'} variant="soft">
                      {detail.status === 'active' ? '账号正常' : '账号已禁用'}
                    </Badge>
                  </div>
                </div>
              </div>

              <dl className="user-detail-grid">
                <div><dt><EnvelopeSimple />邮箱</dt><dd>{detail.email}</dd></div>
                <div><dt><CalendarBlank />注册时间</dt><dd>{displayDate(detail.created_at)}</dd></div>
                <div><dt><Phone />手机号</dt><dd>{profileValue(detail.profile?.phone)}</dd></div>
                <div><dt><IdentificationBadge />性别</dt><dd>{profileValue(detail.profile?.gender)}</dd></div>
                <div><dt><CalendarBlank />生日</dt><dd>{detail.profile?.birthday ? displayDate(detail.profile.birthday) : '未填写'}</dd></div>
                <div><dt><Buildings />公司</dt><dd>{profileValue(detail.profile?.company)}</dd></div>
                <div><dt><IdentificationBadge />职业</dt><dd>{profileValue(detail.profile?.occupation)}</dd></div>
                <div><dt><MapPin />城市</dt><dd>{profileValue(detail.profile?.city)}</dd></div>
              </dl>
              <div className="user-detail-long-field"><span>详细地址</span><p>{profileValue(detail.profile?.address)}</p></div>
              <div className="user-detail-long-field"><span>个人简介</span><p>{profileValue(detail.profile?.bio)}</p></div>
            </div>
          )}
          <div className="dialog-actions">
            <Dialog.Close><Button variant="soft" color="gray">关闭</Button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Root>
    </div>
  )
}

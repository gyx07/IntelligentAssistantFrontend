import {
  Archive,
  ArrowClockwise,
  CalendarBlank,
  CheckCircle,
  ClipboardText,
  Copy,
  Eye,
  EyeSlash,
  FileCode,
  FileText,
  ImageSquare,
  Key,
  Link as LinkIcon,
  LockKey,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  ShieldCheck,
  Stack,
  Trash,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { Badge, Button, Dialog, Select, Tabs, TextArea, TextField } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ConfirmActionDialog } from '../../components/common/ConfirmActionDialog'
import { PageHeader } from '../../components/common/PageHeader'
import { PageSuccessMoment, usePageSuccessMoment } from '../../components/common/PageSuccessMoment'
import { SectionHeader } from '../../components/common/SectionHeader'
import { EmptyState, InlineError, ListSkeleton } from '../../components/common/States'
import { useToast } from '../../contexts/ToastContext'
import { api, ApiError } from '../../lib/api'
import { submitFormOnEnter } from '../../lib/formKeyboard'
import type {
  FeishuCredential,
  FeishuCredentialReveal,
  FeishuDocument,
  FeishuDocumentCategory,
  FeishuDocumentDetail,
  FeishuOverview,
  FeishuRequirement,
  FeishuRequirementStatus,
} from '../../types/api'

type IntakeCategory = FeishuDocumentCategory | 'credential'

const intakeCategories: Array<{
  value: IntakeCategory
  label: string
  description: string
  icon: typeof ClipboardText
}> = [
  { value: 'requirement', label: '需求', description: '标题与 DDL 必填，说明可选', icon: ClipboardText },
  { value: 'development_doc', label: '开发文档', description: '保存标题与可选链接', icon: FileCode },
  { value: 'credential', label: '账密与密钥', description: '灵活字段，整体加密', icon: LockKey },
  { value: 'other', label: '其他', description: '保存文字或截图内容', icon: Archive },
]

const categoryCopy: Record<FeishuDocumentCategory, string> = {
  requirement: '需求',
  development_doc: '开发文档',
  other: '其他资料',
}

type ResourceFilter = 'all' | 'credential' | FeishuDocumentCategory

const resourceFilters: Array<{ value: ResourceFilter; label: string }> = [
  { value: 'all', label: '全部类型' },
  { value: 'requirement', label: '需求' },
  { value: 'development_doc', label: '开发文档' },
  { value: 'other', label: '其他资料' },
  { value: 'credential', label: '账密与密钥' },
]

const resourceGroupDefinitions: Array<{
  value: Exclude<ResourceFilter, 'all'>
  label: string
  description: string
  icon: typeof ClipboardText
}> = [
  { value: 'requirement', label: '需求', description: '需求背景、验收说明和截止信息', icon: ClipboardText },
  { value: 'development_doc', label: '开发文档', description: '项目文档与飞书原文入口', icon: FileCode },
  { value: 'other', label: '其他资料', description: '补充记录、截图和临时资料', icon: Archive },
  { value: 'credential', label: '账密与密钥', description: '独立加密保存的敏感字段', icon: LockKey },
]

interface CredentialDraftField {
  id: string
  label: string
  value: string
  visible: boolean
}

interface CredentialEditForm {
  id: string
  title: string
  entries: CredentialDraftField[]
  notes: string
}

interface RequirementStatusChange {
  requirement: FeishuRequirement
  nextStatus: FeishuRequirementStatus
}

let credentialFieldSequence = 0

function createCredentialField(label = '', value = ''): CredentialDraftField {
  credentialFieldSequence += 1
  return { id: `secret-field-${credentialFieldSequence}`, label, value, visible: false }
}

function initialCredentialFields() {
  return [createCredentialField('账号'), createCredentialField('密码')]
}

function ddlDatePreview(value: string) {
  if (!/^\d+$/.test(value)) return ''
  const days = Number(value)
  if (!Number.isSafeInteger(days) || days < 0 || days > 3650) return ''
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })
}

const requirementColumns: Array<{ value: FeishuRequirementStatus; label: string }> = [
  { value: 'not_started', label: '待开始' },
  { value: 'in_progress', label: '进行中' },
  { value: 'blocked', label: '已阻塞' },
  { value: 'completed', label: '已完成' },
  { value: 'cancelled', label: '已取消' },
]

const priorityCopy = {
  low: { label: '低', color: 'gray' as const },
  medium: { label: '中', color: 'blue' as const },
  high: { label: '高', color: 'orange' as const },
  urgent: { label: '紧急', color: 'red' as const },
}

const requirementStatusCopy: Record<FeishuRequirementStatus, { label: string; color: 'gray' | 'blue' | 'orange' | 'green' }> = {
  not_started: { label: '待开始', color: 'gray' },
  in_progress: { label: '进行中', color: 'blue' },
  blocked: { label: '已阻塞', color: 'orange' },
  completed: { label: '已完成', color: 'green' },
  cancelled: { label: '已取消', color: 'gray' },
}

function errorMessage(reason: unknown, fallback: string) {
  return reason instanceof ApiError ? reason.message : fallback
}

function SourceLink({ href, children }: { href: string | null; children?: React.ReactNode }) {
  if (!href) return null
  return (
    <a className="feishu-source-link" href={href} target="_blank" rel="noreferrer">
      <LinkIcon />{children ?? '打开飞书原文'}
    </a>
  )
}

function DocumentResourceCard({
  document,
  onOpen,
  onArchive,
}: {
  document: FeishuDocument
  onOpen: () => void
  onArchive: () => void
}) {
  return (
    <article className="feishu-resource-card">
      <div className="feishu-resource-top">
        <Badge variant="soft" color={document.category === 'requirement' ? 'amber' : document.category === 'development_doc' ? 'blue' : 'gray'}>
          {categoryCopy[document.category]}
        </Badge>
        <time>{new Date(document.updated_at).toLocaleDateString('zh-CN')}</time>
      </div>
      <h3>{document.title}</h3>
      <p>{document.summary ?? (document.status === 'analyzing' ? '正在整理资料内容...' : '暂无摘要')}</p>
      {document.error_message && <span className="feishu-document-error">{document.error_message}</span>}
      <div className="feishu-resource-footer">
        <div>
          <Button size="1" variant="soft" color="gray" onClick={onOpen}><FileText />查看详情</Button>
          <SourceLink href={document.source_url} />
        </div>
        <Button size="1" variant="ghost" color="gray" onClick={onArchive}><Archive />归档</Button>
      </div>
    </article>
  )
}

function CredentialResourceCard({
  credential,
  onOpen,
}: {
  credential: FeishuCredential
  onOpen: () => void
}) {
  return (
    <article className="feishu-resource-card feishu-resource-credential">
      <div className="feishu-resource-top">
        <Badge variant="soft" color="green">账密与密钥</Badge>
        <time>{new Date(credential.updated_at).toLocaleDateString('zh-CN')}</time>
      </div>
      <h3>{credential.title}</h3>
      <p>{credential.entry_count} 个加密字段：{credential.entry_labels.join('、')}。进入保管库后可以查看或逐项复制。</p>
      <div className="feishu-resource-footer">
        <div>
          <Button size="1" variant="soft" color="gray" onClick={onOpen}>
            <Key />进入账密库
          </Button>
        </div>
      </div>
    </article>
  )
}

function CredentialFieldsEditor({
  fields,
  onChange,
}: {
  fields: CredentialDraftField[]
  onChange: (fields: CredentialDraftField[]) => void
}) {
  function updateField(id: string, patch: Partial<CredentialDraftField>) {
    onChange(fields.map((field) => field.id === id ? { ...field, ...patch } : field))
  }

  return (
    <div className="feishu-secret-editor">
      {fields.map((field, index) => (
        <div className="feishu-secret-row" key={field.id}>
          <TextField.Root
            value={field.label}
            onChange={(event) => updateField(field.id, { label: event.target.value })}
            placeholder={`字段 ${index + 1}，如账号、AK、密码`}
            aria-label={`第 ${index + 1} 个字段名称`}
          />
          <TextField.Root
            type={field.visible ? 'text' : 'password'}
            value={field.value}
            onChange={(event) => updateField(field.id, { value: event.target.value })}
            autoComplete="new-password"
            placeholder="输入需要加密保存的值"
            aria-label={`${field.label || `字段 ${index + 1}`}的值`}
          />
          <Button
            type="button"
            size="1"
            variant="ghost"
            color="gray"
            onClick={() => updateField(field.id, { visible: !field.visible })}
            aria-label={field.visible ? '隐藏字段值' : '显示字段值'}
          >
            {field.visible ? <EyeSlash /> : <Eye />}
          </Button>
          <Button
            type="button"
            size="1"
            variant="ghost"
            color="red"
            disabled={fields.length === 1}
            onClick={() => onChange(fields.filter((item) => item.id !== field.id))}
            aria-label="删除该字段"
          >
            <Trash />
          </Button>
        </div>
      ))}
      <Button
        className="feishu-add-secret-field"
        type="button"
        size="1"
        variant="soft"
        color="gray"
        disabled={fields.length >= 20}
        onClick={() => onChange([...fields, createCredentialField()])}
      >
        <Plus />添加字段
      </Button>
    </div>
  )
}

export function FeishuPage() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { moment, showSuccessMoment, dismissSuccessMoment } = usePageSuccessMoment()
  const location = useLocation()
  const navigate = useNavigate()
  const [category, setCategory] = useState<IntakeCategory>('requirement')
  const [title, setTitle] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [content, setContent] = useState('')
  const [ddlDays, setDdlDays] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [credentialFields, setCredentialFields] = useState<CredentialDraftField[]>(initialCredentialFields)
  const [notes, setNotes] = useState('')
  const [credentialPaste, setCredentialPaste] = useState('')
  const [search, setSearch] = useState('')
  const [requirementSearch, setRequirementSearch] = useState('')
  const [resourceFilter, setResourceFilter] = useState<ResourceFilter>('all')
  const [error, setError] = useState('')
  const [revealed, setRevealed] = useState<FeishuCredentialReveal | null>(null)
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null)
  const [selectedRequirementId, setSelectedRequirementId] = useState<string | null>(null)
  const [credentialEdit, setCredentialEdit] = useState<CredentialEditForm | null>(null)
  const [credentialEditConfirmOpen, setCredentialEditConfirmOpen] = useState(false)
  const [requirementStatusChange, setRequirementStatusChange] = useState<RequirementStatusChange | null>(null)
  const activeSection = location.pathname.endsWith('/new')
    ? 'new'
    : location.pathname.endsWith('/requirements')
      ? 'requirements'
      : location.pathname.endsWith('/credentials')
        ? 'credentials'
        : 'documents'
  const imagePreviewUrl = useMemo(() => image ? URL.createObjectURL(image) : '', [image])

  useEffect(() => {
    if (!location.pathname.endsWith('/new')) return
    const requestedCategory = new URLSearchParams(location.search).get('category')
    if (intakeCategories.some((item) => item.value === requestedCategory)) {
      setCategory(requestedCategory as IntakeCategory)
      setError('')
      setImage(null)
    }
  }, [location.pathname, location.search])

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
  }, [imagePreviewUrl])

  const overview = useQuery({
    queryKey: ['feishu-overview'],
    queryFn: () => api.get<FeishuOverview>('/feishu/overview'),
    refetchInterval: 5_000,
  })
  const documents = useQuery({
    queryKey: ['feishu-documents'],
    queryFn: () => api.get<FeishuDocument[]>('/feishu/documents'),
    refetchInterval: 5_000,
  })
  const documentDetail = useQuery({
    queryKey: ['feishu-document-detail', selectedDocumentId],
    queryFn: () => api.get<FeishuDocumentDetail>(`/feishu/documents/${selectedDocumentId}`),
    enabled: Boolean(selectedDocumentId),
  })
  const requirements = useQuery({
    queryKey: ['feishu-requirements'],
    queryFn: () => api.get<FeishuRequirement[]>('/feishu/requirements'),
    refetchInterval: 5_000,
  })
  const reminders = useQuery({
    queryKey: ['feishu-reminders'],
    queryFn: () => api.get<FeishuRequirement[]>('/feishu/reminders'),
    refetchInterval: 60_000,
  })
  const credentials = useQuery({
    queryKey: ['feishu-credentials'],
    queryFn: () => api.get<FeishuCredential[]>('/feishu/credentials'),
    refetchInterval: 15_000,
  })

  function refreshAll() {
    queryClient.invalidateQueries({ queryKey: ['feishu-overview'] })
    queryClient.invalidateQueries({ queryKey: ['feishu-documents'] })
    queryClient.invalidateQueries({ queryKey: ['feishu-requirements'] })
    queryClient.invalidateQueries({ queryKey: ['feishu-reminders'] })
    queryClient.invalidateQueries({ queryKey: ['feishu-credentials'] })
  }

  function resetForm() {
    setTitle('')
    setSourceUrl('')
    setContent('')
    setDdlDays('')
    setImage(null)
    setCredentialFields(initialCredentialFields())
    setNotes('')
    setCredentialPaste('')
  }

  const createDocument = useMutation({
    mutationFn: async () => {
      const form = new FormData()
      form.append('title', title.trim())
      form.append('category', category)
      if (sourceUrl.trim()) form.append('source_url', sourceUrl.trim())
      if (content.trim()) form.append('content', content.trim())
      if (category === 'requirement') form.append('ddl_days', ddlDays)
      if (image) form.append('image', image)
      return api.upload<FeishuDocument>('/feishu/documents', form)
    },
    onSuccess: (document) => {
      setError('')
      resetForm()
      refreshAll()
      showSuccessMoment('资料已整理', `${document.title} 已放入资料库`)
    },
    onError: (reason) => setError(errorMessage(reason, '资料保存失败')),
  })

  const createCredential = useMutation({
    mutationFn: () => api.post<FeishuCredential>('/feishu/credentials', {
      title: title.trim(),
      entries: credentialFields.map((field) => ({ label: field.label.trim(), value: field.value })),
      notes: notes.trim() || null,
    }),
    onSuccess: (credential) => {
      setError('')
      resetForm()
      refreshAll()
      showSuccessMoment('账密已安全保存', `${credential.title} 已放入加密资料库`)
    },
    onError: (reason) => setError(errorMessage(reason, '账密保存失败')),
  })

  const updateRequirement = useMutation({
    mutationFn: ({ id, status, version }: { id: string; status: FeishuRequirementStatus; version: number }) =>
      api.patch<FeishuRequirement>(`/feishu/requirements/${id}`, {
        status,
        expected_version: version,
      }),
    onSuccess: (requirement) => {
      setRequirementStatusChange(null)
      refreshAll()
      showToast({
        title: '需求状态已更新',
        description: `${requirement.title} 已改为${requirementStatusCopy[requirement.status].label}`,
      })
    },
    onError: (reason) => setError(errorMessage(reason, '需求状态更新失败')),
  })

  const archiveDocument = useMutation({
    mutationFn: (id: string) => api.patch<FeishuDocument>(`/feishu/documents/${id}`, { is_archived: true }),
    onSuccess: () => {
      refreshAll()
      showToast({ title: '资料已归档' })
    },
  })

  const removeDocument = useMutation({
    mutationFn: (id: string) => api.delete<void>(`/feishu/documents/${id}`),
    onSuccess: () => {
      setSelectedDocumentId(null)
      refreshAll()
      showToast({ title: '资料已删除' })
    },
    onError: (reason) => setError(errorMessage(reason, '资料删除失败')),
  })

  const removeCredential = useMutation({
    mutationFn: (id: string) => api.delete<void>(`/feishu/credentials/${id}`),
    onSuccess: () => {
      setRevealed(null)
      refreshAll()
      showToast({ title: '账密记录已删除' })
    },
  })

  const revealCredential = useMutation({
    mutationFn: (id: string) => api.get<FeishuCredentialReveal>(`/feishu/credentials/${id}/reveal`),
    onSuccess: setRevealed,
    onError: (reason) => setError(errorMessage(reason, '账密解密失败')),
  })

  const loadCredentialForEdit = useMutation({
    mutationFn: (id: string) => api.get<FeishuCredentialReveal>(`/feishu/credentials/${id}/reveal`),
    onSuccess: (detail) => setCredentialEdit({
      id: detail.id,
      title: detail.title,
      entries: detail.entries.map((entry) => createCredentialField(entry.label, entry.value)),
      notes: detail.notes ?? '',
    }),
    onError: (reason) => setError(errorMessage(reason, '账密信息读取失败')),
  })

  const updateCredential = useMutation({
    mutationFn: (form: CredentialEditForm) => api.patch<FeishuCredential>(`/feishu/credentials/${form.id}`, {
      title: form.title.trim(),
      entries: form.entries.map((field) => ({ label: field.label.trim(), value: field.value })),
      notes: form.notes.trim() || null,
    }),
    onSuccess: (credential) => {
      setCredentialEditConfirmOpen(false)
      setCredentialEdit(null)
      setRevealed(null)
      refreshAll()
      showToast({ title: '账密已更新', description: credential.title })
    },
    onError: (reason) => setError(errorMessage(reason, '账密更新失败')),
  })

  const copyCredential = useMutation({
    mutationFn: async ({ id, index, label }: { id: string; index: number; label: string }) => {
      const detail = revealed?.id === id
        ? revealed
        : await api.get<FeishuCredentialReveal>(`/feishu/credentials/${id}/reveal`)
      const entry = detail.entries[index]
      if (!entry) throw new Error('字段不存在')
      await navigator.clipboard.writeText(entry.value)
      return label
    },
    onSuccess: (label) => showToast({ title: `${label}已复制` }),
    onError: (reason) => setError(errorMessage(reason, '复制失败，请检查浏览器剪贴板权限')),
  })

  const requirementsByStatus = useMemo(() => {
    const groups = new Map<FeishuRequirementStatus, FeishuRequirement[]>(
      requirementColumns.map((column) => [column.value, []]),
    )
    for (const requirement of requirements.data ?? []) groups.get(requirement.status)?.push(requirement)
    return groups
  }, [requirements.data])

  const visibleRequirementsByStatus = useMemo(() => {
    const keyword = requirementSearch.trim().toLocaleLowerCase()
    if (!keyword) return requirementsByStatus
    const groups = new Map<FeishuRequirementStatus, FeishuRequirement[]>(
      requirementColumns.map((column) => [column.value, []]),
    )
    for (const requirement of requirements.data ?? []) {
      const searchable = `${requirement.title} ${requirement.description ?? ''} ${requirement.source_title}`
        .toLocaleLowerCase()
      if (searchable.includes(keyword)) groups.get(requirement.status)?.push(requirement)
    }
    return groups
  }, [requirementSearch, requirements.data, requirementsByStatus])

  const filteredDocuments = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase()
    return (documents.data ?? []).filter((document) => {
      const categoryMatches = resourceFilter === 'all' || (
        resourceFilter !== 'credential' && document.category === resourceFilter
      )
      const keywordMatches = !keyword || `${document.title} ${document.summary ?? ''}`
        .toLocaleLowerCase()
        .includes(keyword)
      return categoryMatches && keywordMatches
    })
  }, [documents.data, resourceFilter, search])

  const filteredCredentials = useMemo(() => {
    if (resourceFilter !== 'all' && resourceFilter !== 'credential') return []
    const keyword = search.trim().toLocaleLowerCase()
    return (credentials.data ?? []).filter((credential) => !keyword || (
      `${credential.title} ${credential.entry_labels.join(' ')}`.toLocaleLowerCase().includes(keyword)
    ))
  }, [credentials.data, resourceFilter, search])

  const resourceGroups = useMemo(() => resourceGroupDefinitions.map((group) => ({
    ...group,
    documents: group.value === 'credential'
      ? []
      : filteredDocuments.filter((document) => document.category === group.value),
    credentials: group.value === 'credential' ? filteredCredentials : [],
  })).filter((group) => group.documents.length + group.credentials.length > 0), [
    filteredCredentials,
    filteredDocuments,
  ])
  const selectedRequirement = useMemo(
    () => (requirements.data ?? []).find((item) => item.id === selectedRequirementId) ?? null,
    [requirements.data, selectedRequirementId],
  )

  const selectedCategory = intakeCategories.find((item) => item.value === category) ?? intakeCategories[0]
  const needsContent = category !== 'development_doc' && category !== 'credential'
  const validCredentialFields = credentialFields.length > 0 && credentialFields.every(
    (field) => field.label.trim() && field.value.trim(),
  )
  const validDdl = /^\d+$/.test(ddlDays) && Number(ddlDays) >= 0 && Number(ddlDays) <= 3650
  const ddlPreview = ddlDatePreview(ddlDays)
  const canSubmit = Boolean(
    title.trim()
      && (category === 'development_doc'
        ? true
        : category === 'credential'
          ? validCredentialFields
          : category === 'requirement'
            ? validDdl
            : Boolean(content.trim() || image)),
  )
  const isSaving = createDocument.isPending || createCredential.isPending

  function submitCapture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit || isSaving) return
    if (category === 'credential') createCredential.mutate()
    else createDocument.mutate()
  }

  function submitCredentialEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!credentialEdit || updateCredential.isPending) return
    const invalid = !credentialEdit.title.trim()
      || credentialEdit.entries.length === 0
      || credentialEdit.entries.some((entry) => !entry.label.trim() || !entry.value.trim())
    if (!invalid) setCredentialEditConfirmOpen(true)
  }

  function parseCredentialText() {
    const parsedFields: CredentialDraftField[] = []
    let parsedTitle = ''
    let parsedNotes = ''
    for (const line of credentialPaste.split(/\r?\n/)) {
      const match = line.match(/^\s*([^：:]+)[：:]\s*(.*?)\s*$/)
      if (!match || !match[2]) continue
      const label = match[1].trim()
      const value = match[2]
      if (/^(标题|名称|title)$/i.test(label)) parsedTitle = value
      else if (/^(备注|说明|notes)$/i.test(label)) parsedNotes = value
      else parsedFields.push(createCredentialField(label, value))
    }
    if (parsedTitle) setTitle(parsedTitle)
    if (parsedNotes) setNotes(parsedNotes)
    if (parsedFields.length === 0) {
      setError('没有识别到“字段名：字段值”，请检查格式后重试。')
      return
    }
    setCredentialFields(parsedFields)
    setError('')
    showToast({ title: `已填入 ${parsedFields.length} 个加密字段`, description: '保存前请核对字段名和值' })
  }

  function applyCredentialPreset(labels: string[]) {
    setCredentialFields(labels.map((label) => createCredentialField(label)))
    setError('')
  }

  async function copyDocumentContent() {
    const rawContent = documentDetail.data?.raw_content
    if (!rawContent) return
    try {
      await navigator.clipboard.writeText(rawContent)
      showToast({ title: '资料原文已复制' })
    } catch {
      setError('复制失败，请检查浏览器剪贴板权限')
    }
  }

  function handleContentPaste(event: React.ClipboardEvent<HTMLTextAreaElement>) {
    const imageItem = Array.from(event.clipboardData.items).find((item) =>
      item.kind === 'file' && item.type.startsWith('image/'),
    )
    const pastedImage = imageItem?.getAsFile()
    if (!pastedImage) return

    event.preventDefault()
    const extension = pastedImage.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'
    setImage(new File(
      [pastedImage],
      `clipboard-${Date.now()}.${extension}`,
      { type: pastedImage.type || 'image/png' },
    ))
    setError('')
    showToast({ title: '截图已粘贴', description: '保存时将用于本次 OCR，不会保存原图' })
  }

  return (
    <div className="page-container feishu-page">
      <PageHeader
        eyebrow="FEISHU WORKSPACE"
        title={{ new: '新建飞书资料', documents: '飞书资料库', requirements: '需求看板', credentials: '账密与密钥' }[activeSection]}
        description={{
          new: '保存文字、截图识别结果、文档链接或加密字段。',
          documents: '搜索和回看已经整理完成的飞书资料。',
          requirements: '按状态跟踪需求、截止日期和临期提醒。',
          credentials: '集中保管账号、密码、AK、SK 和其他敏感字段。',
        }[activeSection]}
        action={(
          <Button variant="soft" color="gray" onClick={refreshAll}>
            <ArrowClockwise />刷新
          </Button>
        )}
      />

      <nav className="feishu-local-nav" aria-label="飞书资料栏目">
        <NavLink to="/feishu/new"><Plus />新建</NavLink>
        <NavLink to="/feishu/library"><Stack />资料库</NavLink>
        <NavLink to="/feishu/requirements"><ClipboardText />需求</NavLink>
        <NavLink to="/feishu/credentials"><Key />账密</NavLink>
      </nav>

      {activeSection === 'new' && (
        <form
          className="feishu-capture-panel"
          onSubmit={submitCapture}
          onKeyDown={submitFormOnEnter}
        >
        <div className="feishu-capture-heading">
          <div>
            <span className="feishu-capture-icon"><Plus weight="bold" /></span>
            <div><h2>新建资料</h2><p>先选择资料类型，系统只显示当前需要填写的内容。</p></div>
          </div>
          <span className="feishu-safety-note"><ShieldCheck />账密与密钥不会发送给模型</span>
        </div>

        <div className="feishu-category-picker" role="radiogroup" aria-label="资料类型">
          {intakeCategories.map((item) => {
            const Icon = item.icon
            return (
              <button
                type="button"
                role="radio"
                aria-checked={category === item.value}
                className={category === item.value ? 'active' : ''}
                key={item.value}
                onClick={() => {
                  setCategory(item.value)
                  setError('')
                  setImage(null)
                }}
              >
                <Icon weight={category === item.value ? 'fill' : 'regular'} />
                <span><strong>{item.label}</strong><small>{item.description}</small></span>
              </button>
            )
          })}
        </div>

        <div className="feishu-capture-form">
          <label className="field-block">
            <span>标题</span>
            <TextField.Root value={title} onChange={(event) => setTitle(event.target.value)} placeholder={`${selectedCategory.label}标题`} />
          </label>
          {category !== 'credential' && (
            <label className="field-block">
              <span>飞书链接（可选）</span>
              <TextField.Root type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://...">
                <TextField.Slot><LinkIcon /></TextField.Slot>
              </TextField.Root>
            </label>
          )}

          {category === 'requirement' && (
            <label className="field-block">
              <span>DDL（天）</span>
              <TextField.Root type="number" min="0" max="3650" step="1" value={ddlDays} onChange={(event) => setDdlDays(event.target.value)} placeholder="例如 2">
                <TextField.Slot><CalendarBlank /></TextField.Slot>
              </TextField.Root>
              <small>{ddlPreview ? `截止日期：${ddlPreview}` : '填写从今天开始计算的天数，0 表示今天截止。'}</small>
            </label>
          )}

          {category === 'credential' && (
            <>
              <div className="field-block feishu-field-wide feishu-credential-paste">
                <span>快速粘贴（可选）</span>
                <TextArea value={credentialPaste} onChange={(event) => setCredentialPaste(event.target.value)} placeholder={'标题：生产环境\n账号：developer@example.com\n密码：password-1\n密码：password-2\nAK：your-access-key\nSK：your-secret-key'} rows={5} />
                <div><small>每行按“字段名：字段值”解析，同名字段可以重复。</small><Button type="button" size="1" variant="soft" color="gray" disabled={!credentialPaste.trim()} onClick={parseCredentialText}>填入字段</Button></div>
              </div>
              <div className="field-block feishu-field-wide">
                <span>字段组合</span>
                <div className="feishu-credential-presets" aria-label="常用字段组合">
                  <span>快速选择</span>
                  <Button type="button" size="1" variant="soft" color="gray" onClick={() => applyCredentialPreset(['账号', '密码'])}>账号 + 密码</Button>
                  <Button type="button" size="1" variant="soft" color="gray" onClick={() => applyCredentialPreset(['AK', 'SK'])}>AK + SK</Button>
                  <Button type="button" size="1" variant="soft" color="gray" onClick={() => applyCredentialPreset(['密码'])}>仅密码</Button>
                </div>
                <CredentialFieldsEditor fields={credentialFields} onChange={setCredentialFields} />
                <small>字段名称和值会一起加密；最多保存 20 个字段。</small>
              </div>
              <label className="field-block feishu-field-wide">
                <span>备注（可选）</span>
                <TextArea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="例如用途、环境或注意事项。" rows={3} />
              </label>
            </>
          )}

          {needsContent && (
            <div className="field-block feishu-field-wide feishu-content-paste">
              <label htmlFor="feishu-content-input">
                {category === 'requirement' ? '需求说明（可选）' : '资料内容'}
              </label>
              <TextArea
                id="feishu-content-input"
                value={content}
                onChange={(event) => setContent(event.target.value)}
                onPaste={handleContentPaste}
                placeholder={category === 'requirement'
                  ? '可选填需求背景、验收标准等说明；也可以粘贴截图补充。'
                  : '复制文字到这里；也可以先截屏，再按 Ctrl + V 直接粘贴截图。截图将识别为文字并保留段落排版。'}
                rows={7}
              />
              {image ? (
                <div className="feishu-pasted-image">
                  <img src={imagePreviewUrl} alt="已粘贴的截图预览" />
                  <div>
                    <ImageSquare weight="duotone" />
                    <span><strong>截图已粘贴</strong><small>仅用于本次 OCR，原图不会保存到本地。</small></span>
                  </div>
                  <button type="button" onClick={() => setImage(null)} aria-label="移除已粘贴的截图"><X /></button>
                </div>
              ) : (
                <small className="feishu-paste-hint"><ImageSquare />支持直接粘贴 JPG、PNG、WEBP 截图</small>
              )}
            </div>
          )}
        </div>

        {error && <InlineError message={error} />}
        <div className="feishu-capture-actions">
          <span>{category === 'credential' ? '敏感字段将使用独立密钥整体加密。' : category === 'requirement' ? '需求说明可留空；填写后只做 OCR 和排版。' : '整理结果只属于当前登录账号。'}</span>
          <Button
            type="submit"
            disabled={!canSubmit}
            loading={isSaving}
          >
            {category === 'credential' ? <LockKey /> : <CheckCircle />}
            {category === 'credential' ? '加密保存' : '保存资料'}
          </Button>
        </div>
        </form>
      )}

      {(overview.isError || documents.isError || requirements.isError || credentials.isError) && (
        <InlineError message="部分资料暂时无法同步，系统会继续重试。" />
      )}

      <Tabs.Root value={activeSection} className="workspace-tabs feishu-tabs">

        <Tabs.Content value="documents">
          <section className="content-section feishu-documents-section">
            <SectionHeader
              className="feishu-section-heading"
              icon={<Stack weight="duotone" />}
              title="已整理资料"
              description="查看保存的正文、OCR 结果和可选飞书链接。"
              action={(
                <TextField.Root className="feishu-search-control" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索标题或摘要">
                  <TextField.Slot><MagnifyingGlass /></TextField.Slot>
                </TextField.Root>
              )}
            />
            <div className="feishu-resource-filters" role="group" aria-label="按资料类型筛选">
              {resourceFilters.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={resourceFilter === option.value ? 'active' : ''}
                  aria-pressed={resourceFilter === option.value}
                  onClick={() => setResourceFilter(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {(documents.isLoading || credentials.isLoading) ? <ListSkeleton rows={4} /> : (filteredDocuments.length + filteredCredentials.length) === 0 ? (
              <EmptyState icon={<FileText />} title="没有匹配的资料" description="调整资料类型或搜索关键词后再试。" />
            ) : (
              <div className="feishu-resource-groups">
                {resourceGroups.map((group) => {
                  const Icon = group.icon
                  const count = group.documents.length + group.credentials.length
                  return (
                    <section className={`feishu-resource-group ${group.value}`} key={group.value}>
                      <header>
                        <span className="feishu-resource-group-icon"><Icon weight="duotone" /></span>
                        <div><h3>{group.label}</h3><p>{group.description}</p></div>
                        <b>{count} 项</b>
                      </header>
                      <div className="feishu-resource-grid">
                        {group.documents.map((document) => (
                          <DocumentResourceCard
                            key={document.id}
                            document={document}
                            onOpen={() => setSelectedDocumentId(document.id)}
                            onArchive={() => archiveDocument.mutate(document.id)}
                          />
                        ))}
                        {group.credentials.map((credential) => (
                          <CredentialResourceCard
                            key={credential.id}
                            credential={credential}
                            onOpen={() => navigate('/feishu/credentials')}
                          />
                        ))}
                      </div>
                    </section>
                  )
                })}
              </div>
            )}
          </section>
        </Tabs.Content>

        <Tabs.Content value="requirements">
          <section className="feishu-overview-strip feishu-board-overview" aria-label="需求概览">
            <div><ClipboardText /><span>全部需求</span><strong>{overview.data?.requirement_count ?? 0}</strong></div>
            <div><CalendarBlank /><span>待开始</span><strong>{requirementsByStatus.get('not_started')?.length ?? 0}</strong></div>
            <div><ArrowClockwise /><span>进行中</span><strong>{requirementsByStatus.get('in_progress')?.length ?? 0}</strong></div>
            <div className={(overview.data?.overdue_count ?? 0) > 0 ? 'danger' : ''}>
              <WarningCircle /><span>临期和逾期</span>
              <strong>{(overview.data?.due_soon_count ?? 0) + (overview.data?.overdue_count ?? 0)}</strong>
            </div>
          </section>
          {(reminders.data?.length ?? 0) > 0 && (
            <section className="feishu-reminder-panel">
              <header><WarningCircle weight="fill" /><div><strong>截止提醒</strong><span>优先处理即将到期或已经逾期的需求</span></div></header>
              <div>
                {reminders.data?.slice(0, 4).map((item) => (
                  <article className={item.reminder_state} key={item.id}>
                    <span>{item.reminder_state === 'overdue' ? `逾期 ${Math.abs(item.days_remaining ?? 0)} 天` : item.days_remaining === 0 ? '今天截止' : `${item.days_remaining} 天后截止`}</span>
                    <strong>{item.title}</strong>
                    <SourceLink href={item.source_url}>{item.source_title}</SourceLink>
                  </article>
                ))}
              </div>
            </section>
          )}
          {(requirements.data?.length ?? 0) === 0 ? (
            <section className="content-section"><EmptyState icon={<CheckCircle />} title="还没有需求" description="添加需求资料后，整理出的任务会出现在这里。" /></section>
          ) : (
            <section className="feishu-board-shell">
              <div className="feishu-board-toolbar">
                <div><h2>状态泳道</h2><p>每列独立滚动，需求再多也不会拉长整个页面。</p></div>
                <TextField.Root value={requirementSearch} onChange={(event) => setRequirementSearch(event.target.value)} placeholder="搜索需求标题或说明">
                  <TextField.Slot><MagnifyingGlass /></TextField.Slot>
                </TextField.Root>
              </div>
              <div className="feishu-requirements-scroll">
                <div className="feishu-requirements-board">
                  {requirementColumns.map((column) => {
                    const items = visibleRequirementsByStatus.get(column.value) ?? []
                    const total = requirementsByStatus.get(column.value)?.length ?? 0
                    return (
                      <section className={`requirement-lane ${column.value}`} key={column.value}>
                        <header>
                          <strong>{column.label}</strong>
                          <b aria-label={`${column.label}共 ${total} 项`}>
                            {requirementSearch.trim() ? `${items.length}/${total}` : total}
                          </b>
                        </header>
                        <div className="requirement-lane-body">
                          {items.map((requirement) => {
                            const priority = priorityCopy[requirement.priority]
                            return (
                              <article
                                className={`requirement-card ${requirement.reminder_state}`}
                                key={requirement.id}
                              >
                                <button
                                  type="button"
                                  className="requirement-card-open"
                                  aria-label={`查看需求 ${requirement.title} 的详情`}
                                  onClick={() => setSelectedRequirementId(requirement.id)}
                                />
                                <div className="requirement-card-top">
                                  <Badge color={priority.color} variant="soft">{priority.label}优先级</Badge>
                                  {requirement.due_date && <time>{requirement.due_date}</time>}
                                </div>
                                <h3>{requirement.title}</h3>
                                {requirement.description && <p>{requirement.description}</p>}
                                <SourceLink href={requirement.source_url}>{requirement.source_title}</SourceLink>
                                <Select.Root
                                  value={requirement.status}
                                  onValueChange={(value) => {
                                    const nextStatus = value as FeishuRequirementStatus
                                    if (nextStatus !== requirement.status) {
                                      setError('')
                                      setRequirementStatusChange({ requirement, nextStatus })
                                    }
                                  }}
                                >
                                  <Select.Trigger aria-label={`修改 ${requirement.title} 的状态`} />
                                  <Select.Content>{requirementColumns.map((option) => <Select.Item key={option.value} value={option.value}>{option.label}</Select.Item>)}</Select.Content>
                                </Select.Root>
                              </article>
                            )
                          })}
                          {items.length === 0 && <div className="requirement-lane-empty">{requirementSearch.trim() ? '没有匹配需求' : '暂无需求'}</div>}
                        </div>
                      </section>
                    )
                  })}
                </div>
              </div>
            </section>
          )}
        </Tabs.Content>

        <Tabs.Content value="credentials">
          <section className="content-section">
            <SectionHeader
              icon={<LockKey weight="duotone" />}
              title="账密与密钥"
              description="按记录保存任意敏感字段，列表默认隐藏字段值。"
              meta={<span className="feishu-safety-note"><ShieldCheck />整体加密存储</span>}
            />
            {credentials.isLoading ? <ListSkeleton rows={3} /> : (credentials.data?.length ?? 0) === 0 ? (
              <EmptyState icon={<LockKey />} title="还没有敏感记录" description="新建资料时选择“账密与密钥”，添加需要保存的字段。" />
            ) : (
              <div className="feishu-credential-list">
                {credentials.data?.map((credential) => {
                  const isRevealed = revealed?.id === credential.id
                  return (
                    <article key={credential.id}>
                      <div className="feishu-credential-mark"><Key weight="duotone" /></div>
                      <div className="feishu-credential-copy">
                        <strong>{credential.title}</strong>
                        <span>{credential.entry_count} 个字段 · {credential.entry_labels.join('、')}</span>
                      </div>
                      <div className="feishu-revealed-fields">
                        {credential.entry_labels.map((label, index) => (
                          <div key={`${label}-${index}`}>
                            <span><b>{label}</b><code>{isRevealed ? revealed.entries[index]?.value ?? '未填写' : '••••••••'}</code></span>
                            <Button
                              size="1"
                              variant="ghost"
                              color="gray"
                              loading={copyCredential.isPending && copyCredential.variables?.id === credential.id && copyCredential.variables.index === index}
                              onClick={() => copyCredential.mutate({ id: credential.id, index, label })}
                              aria-label={`复制${label}`}
                            >
                              <Copy />复制
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="feishu-credential-actions">
                        <Button size="1" variant="soft" color="gray" loading={revealCredential.isPending && revealCredential.variables === credential.id} onClick={() => isRevealed ? setRevealed(null) : revealCredential.mutate(credential.id)}>
                          {isRevealed ? <EyeSlash /> : <Eye />}{isRevealed ? '隐藏' : '查看'}
                        </Button>
                        <Button
                          size="1"
                          variant="soft"
                          color="gray"
                          loading={loadCredentialForEdit.isPending && loadCredentialForEdit.variables === credential.id}
                          onClick={() => loadCredentialForEdit.mutate(credential.id)}
                        >
                          <PencilSimple />修改
                        </Button>
                      </div>
                      <Button size="1" variant="ghost" color="red" onClick={() => window.confirm(`确定删除“${credential.title}”吗？`) && removeCredential.mutate(credential.id)}><Trash /></Button>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </Tabs.Content>
      </Tabs.Root>

      <Dialog.Root
        open={Boolean(selectedRequirement)}
        onOpenChange={(open) => {
          if (!open) setSelectedRequirementId(null)
        }}
      >
        <Dialog.Content className="requirement-detail-dialog" maxWidth="640px">
          {selectedRequirement && (() => {
            const priority = priorityCopy[selectedRequirement.priority]
            const status = requirementStatusCopy[selectedRequirement.status]
            const dueCopy = selectedRequirement.due_date
              ? selectedRequirement.days_remaining === null
                ? selectedRequirement.due_date
                : selectedRequirement.days_remaining < 0
                  ? `${selectedRequirement.due_date}，已逾期 ${Math.abs(selectedRequirement.days_remaining)} 天`
                  : selectedRequirement.days_remaining === 0
                    ? `${selectedRequirement.due_date}，今天截止`
                    : `${selectedRequirement.due_date}，剩余 ${selectedRequirement.days_remaining} 天`
              : '未设置截止日期'
            return (
              <>
                <div className="requirement-detail-heading">
                  <span className="requirement-detail-icon"><ClipboardText weight="duotone" /></span>
                  <div>
                    <div className="requirement-detail-badges">
                      <Badge variant="soft" color={status.color}>{status.label}</Badge>
                      <Badge variant="soft" color={priority.color}>{priority.label}优先级</Badge>
                    </div>
                    <Dialog.Title>{selectedRequirement.title}</Dialog.Title>
                    <Dialog.Description>需求详情与当前跟踪信息</Dialog.Description>
                  </div>
                </div>

                <div className="requirement-detail-meta">
                  <div><span>截止日期</span><strong>{dueCopy}</strong></div>
                  <div><span>提醒时间</span><strong>提前 {selectedRequirement.reminder_days_before} 天</strong></div>
                  <div><span>当前版本</span><strong>v{selectedRequirement.version}</strong></div>
                  <div><span>最近更新</span><strong>{new Date(selectedRequirement.updated_at).toLocaleString('zh-CN')}</strong></div>
                </div>

                <section className="requirement-detail-section">
                  <h3>需求说明</h3>
                  <p>{selectedRequirement.description || '暂未填写需求说明。'}</p>
                </section>

                {selectedRequirement.tags.length > 0 && (
                  <section className="requirement-detail-section">
                    <h3>标签</h3>
                    <div className="requirement-detail-tags">
                      {selectedRequirement.tags.map((tag) => <Badge key={tag} variant="soft" color="gray">{tag}</Badge>)}
                    </div>
                  </section>
                )}

                <div className="requirement-detail-source">
                  <div><span>所属资料</span><strong>{selectedRequirement.source_title}</strong></div>
                  <SourceLink href={selectedRequirement.source_url}>打开飞书原文</SourceLink>
                </div>

                <div className="dialog-actions requirement-detail-actions">
                  <Dialog.Close><Button variant="soft" color="gray">关闭</Button></Dialog.Close>
                </div>
              </>
            )
          })()}
        </Dialog.Content>
      </Dialog.Root>

      <Dialog.Root
        open={Boolean(selectedDocumentId)}
        onOpenChange={(open) => {
          if (!open) setSelectedDocumentId(null)
        }}
      >
        <Dialog.Content className="feishu-detail-dialog" maxWidth="760px">
          {documentDetail.isLoading ? (
            <>
              <Dialog.Title>正在读取资料</Dialog.Title>
              <Dialog.Description>正在加载完整原文和整理结果。</Dialog.Description>
              <ListSkeleton rows={5} />
            </>
          ) : documentDetail.isError || !documentDetail.data ? (
            <>
              <Dialog.Title>资料加载失败</Dialog.Title>
              <Dialog.Description>无法读取这条资料，请关闭后重新打开。</Dialog.Description>
            </>
          ) : (
            <>
              <div className="feishu-detail-heading">
                <div>
                  <Badge variant="soft" color={documentDetail.data.category === 'requirement' ? 'amber' : documentDetail.data.category === 'development_doc' ? 'blue' : 'gray'}>
                    {categoryCopy[documentDetail.data.category]}
                  </Badge>
                  <Dialog.Title>{documentDetail.data.title}</Dialog.Title>
                  <Dialog.Description>
                    收录于 {new Date(documentDetail.data.created_at).toLocaleString('zh-CN')}
                  </Dialog.Description>
                </div>
                <SourceLink href={documentDetail.data.source_url} />
              </div>

              {documentDetail.data.sensitive_content_detected && (
                <div className="feishu-sensitive-warning" role="alert">
                  <WarningCircle weight="fill" />
                  <div><strong>这条资料可能包含账号或密钥</strong><span>它曾按普通资料明文保存。建议删除后改用“账密与密钥”录入并加密保存。</span></div>
                </div>
              )}

              <section className="feishu-detail-section">
                <h3>整理摘要</h3>
                <p>{documentDetail.data.summary || '暂无整理摘要'}</p>
              </section>

              <section className="feishu-detail-section feishu-detail-original">
                <div><h3>原始内容</h3>{documentDetail.data.raw_content && <Button size="1" variant="ghost" color="gray" onClick={copyDocumentContent}><Copy />复制原文</Button>}</div>
                <div className="feishu-detail-raw">
                  {documentDetail.data.raw_content || (documentDetail.data.source_url ? '此资料仅保存标题和飞书链接。' : '没有保存可展示的原始文字。')}
                </div>
              </section>

              {documentDetail.data.tags.length > 0 && (
                <div className="feishu-detail-tags">
                  {documentDetail.data.tags.map((tag) => <Badge key={tag} variant="soft" color="gray">{tag}</Badge>)}
                </div>
              )}

              <div className="dialog-actions">
                <Button
                  color="red"
                  variant="soft"
                  loading={removeDocument.isPending}
                  onClick={() => window.confirm(`确定删除“${documentDetail.data?.title}”吗？删除后无法恢复。`) && selectedDocumentId && removeDocument.mutate(selectedDocumentId)}
                >
                  <Trash />删除资料
                </Button>
                <Dialog.Close><Button variant="soft" color="gray">关闭</Button></Dialog.Close>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Root>

      <Dialog.Root
        open={Boolean(credentialEdit)}
        onOpenChange={(open) => {
          if (!open && !updateCredential.isPending) {
            setCredentialEditConfirmOpen(false)
            setCredentialEdit(null)
          }
        }}
      >
        <Dialog.Content maxWidth="620px">
          <Dialog.Title>修改账密与密钥</Dialog.Title>
          <Dialog.Description>修改后的字段和值会重新整体加密，不会发送给大模型。</Dialog.Description>
          {credentialEdit && (
            <form
              className="feishu-credential-edit-form"
              onSubmit={submitCredentialEdit}
              onKeyDown={submitFormOnEnter}
            >
              <label className="field-block feishu-field-wide">
                <span>标题</span>
                <TextField.Root
                  value={credentialEdit.title}
                  onChange={(event) => setCredentialEdit({ ...credentialEdit, title: event.target.value })}
                />
              </label>
              <div className="field-block feishu-field-wide">
                <span>加密字段</span>
                <CredentialFieldsEditor
                  fields={credentialEdit.entries}
                  onChange={(entries) => setCredentialEdit({ ...credentialEdit, entries })}
                />
              </div>
              <label className="field-block feishu-edit-notes">
                <span>备注（可选）</span>
                <TextArea
                  value={credentialEdit.notes}
                  rows={4}
                  onChange={(event) => setCredentialEdit({ ...credentialEdit, notes: event.target.value })}
                />
              </label>
              <div className="dialog-actions">
                <Dialog.Close><Button type="button" variant="soft" color="gray">取消</Button></Dialog.Close>
                <Button
                  type="submit"
                  loading={updateCredential.isPending}
                  disabled={!credentialEdit.title.trim() || credentialEdit.entries.length === 0 || credentialEdit.entries.some((entry) => !entry.label.trim() || !entry.value.trim())}
                >
                  <CheckCircle />继续确认
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Root>

      <ConfirmActionDialog
        open={Boolean(requirementStatusChange)}
        title="确认修改需求状态？"
        description="状态修改会同步到需求看板，并影响未完成需求统计和截止提醒。"
        confirmLabel="确认修改"
        loading={updateRequirement.isPending}
        onOpenChange={(open) => { if (!open) setRequirementStatusChange(null) }}
        onConfirm={() => requirementStatusChange && updateRequirement.mutate({
          id: requirementStatusChange.requirement.id,
          status: requirementStatusChange.nextStatus,
          version: requirementStatusChange.requirement.version,
        })}
      >
        {requirementStatusChange && (
          <div className="confirm-action-summary">
            <div><span>需求</span><strong>{requirementStatusChange.requirement.title}</strong></div>
            <div><span>当前状态</span><strong>{requirementStatusCopy[requirementStatusChange.requirement.status].label}</strong></div>
            <div><span>修改为</span><strong>{requirementStatusCopy[requirementStatusChange.nextStatus].label}</strong></div>
            {error && <InlineError message={error} />}
          </div>
        )}
      </ConfirmActionDialog>

      <ConfirmActionDialog
        open={credentialEditConfirmOpen}
        title="确认修改账密信息？"
        description="保存后原加密内容会被新内容覆盖，请确认字段名称和值均已核对。"
        confirmLabel="确认保存修改"
        loading={updateCredential.isPending}
        onOpenChange={setCredentialEditConfirmOpen}
        onConfirm={() => credentialEdit && updateCredential.mutate(credentialEdit)}
      >
        {credentialEdit && (
          <div className="confirm-action-summary">
            <div><span>记录</span><strong>{credentialEdit.title.trim()}</strong></div>
            <div><span>加密字段</span><strong>{credentialEdit.entries.length} 个</strong></div>
            {error && <InlineError message={error} />}
          </div>
        )}
      </ConfirmActionDialog>
      <PageSuccessMoment
        moment={moment}
        onDismiss={dismissSuccessMoment}
      />
    </div>
  )
}

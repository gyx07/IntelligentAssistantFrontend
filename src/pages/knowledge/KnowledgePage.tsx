import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowClockwise,
  BookOpenText,
  CloudArrowUp,
  DownloadSimple,
  File,
  FileDoc,
  FilePdf,
  Image,
  MagnifyingGlass,
  Trash,
} from '@phosphor-icons/react'
import {
  AlertDialog,
  Badge,
  Button,
  Callout,
  IconButton,
  Select,
  Tabs,
  TextField,
} from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '../../components/common/PageHeader'
import { SectionHeader } from '../../components/common/SectionHeader'
import { EmptyState, InlineError, ListSkeleton } from '../../components/common/States'
import { KnowledgeDocumentDrawer } from '../../components/knowledge/KnowledgeDocumentDrawer'
import { api, ApiError } from '../../lib/api'
import { submitFormOnEnter } from '../../lib/formKeyboard'
import { downloadKnowledgeFile } from '../../lib/knowledgeFiles'
import type {
  BatchUploadResponse,
  KnowledgeDocument,
  KnowledgeIngestionJob,
  KnowledgeIngestionStatus,
  SearchResponse,
} from '../../types/api'

const statusCopy = {
  indexing: { label: '解析与向量化中', color: 'amber' as const },
  completed: { label: '已入库', color: 'jade' as const },
  failed: { label: '入库失败', color: 'red' as const },
}

const MAX_BATCH_FILES = 20
const DOCUMENTS_PER_PAGE = 8
const IMAGE_FILE_TYPES = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp'])
const DOCUMENT_TYPE_OPTIONS = [
  { value: 'all', label: '全部类型' },
  { value: 'pdf', label: 'PDF' },
  { value: 'docx', label: 'Word（DOCX）' },
  { value: 'txt', label: '文本（TXT）' },
  { value: 'xlsx', label: 'Excel（XLSX）' },
  { value: 'png', label: '图片（PNG）' },
  { value: 'jpg', label: '图片（JPG）' },
  { value: 'jpeg', label: '图片（JPEG）' },
  { value: 'webp', label: '图片（WEBP）' },
] as const
const ACTIVE_INGESTION_STATUSES = new Set<KnowledgeIngestionStatus>([
  'pending_dispatch',
  'queued',
  'processing',
  'retrying',
])

const ingestionStatusCopy: Record<Exclude<KnowledgeIngestionStatus, 'completed'>, {
  label: string
  detail: string
  color: 'amber' | 'blue' | 'red'
}> = {
  pending_dispatch: { label: '等待投递', detail: '等待发送到任务队列', color: 'amber' },
  queued: { label: '排队中', detail: '已进入任务队列，等待 Worker 处理', color: 'amber' },
  processing: { label: '处理中', detail: '正在解析、切分并写入向量', color: 'blue' },
  retrying: { label: '准备重试', detail: '本次处理失败，系统即将重试', color: 'amber' },
  failed: { label: '入库失败', detail: '任务处理失败', color: 'red' },
  dead_letter: { label: '已停止重试', detail: '任务已达到最大重试次数', color: 'red' },
}

interface PendingUpload {
  jobId: string
  path: string
  filename: string
  fileType: string
  size: number
  uploadedAt: number
}

function DocumentIcon({ type }: { type: string }) {
  const normalizedType = type.toLowerCase()
  if (normalizedType === 'pdf') return <FilePdf weight="duotone" />
  if (normalizedType === 'docx') return <FileDoc weight="duotone" />
  if (normalizedType === 'image' || IMAGE_FILE_TYPES.has(normalizedType)) return <Image weight="duotone" />
  return <File weight="duotone" />
}

function uploadFileType(filename: string) {
  const suffix = filename.toLowerCase().split('.').pop()
  if (['pdf', 'docx', 'txt', 'xlsx'].includes(suffix ?? '')) return suffix ?? 'file'
  if (['png', 'jpg', 'jpeg', 'webp'].includes(suffix ?? '')) return 'image'
  return 'file'
}

export function KnowledgePage() {
  const queryClient = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null)
  const [downloadingDocumentId, setDownloadingDocumentId] = useState<string | null>(null)
  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null)
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([])
  const [completedPage, setCompletedPage] = useState(1)
  const [documentNameInput, setDocumentNameInput] = useState('')
  const [documentKeyword, setDocumentKeyword] = useState('')
  const [documentFileType, setDocumentFileType] = useState('all')
  const documentFilterActive = Boolean(documentKeyword || documentFileType !== 'all')
  const canClearDocumentFilters = Boolean(documentNameInput || documentFilterActive)

  const documents = useQuery({
    queryKey: ['knowledge-documents'],
    queryFn: () => api.get<KnowledgeDocument[]>('/knowledge/documents'),
    // 后台任务独立运行，页面使用轻量轮询同步跨进程状态。
    refetchInterval: 2_000,
    refetchIntervalInBackground: true,
    staleTime: 1_000,
  })

  const filteredDocuments = useQuery({
    queryKey: ['knowledge-documents', 'filtered', documentKeyword, documentFileType],
    queryFn: () => {
      const params = new URLSearchParams({ status: 'completed' })
      if (documentKeyword) params.set('keyword', documentKeyword)
      if (documentFileType !== 'all') params.set('file_type', documentFileType)
      return api.get<KnowledgeDocument[]>(`/knowledge/documents?${params.toString()}`)
    },
    enabled: documentFilterActive,
    refetchInterval: 2_000,
    refetchIntervalInBackground: true,
    staleTime: 1_000,
  })

  const ingestionJobs = useQuery({
    queryKey: ['knowledge-ingestions'],
    queryFn: () => api.get<KnowledgeIngestionJob[]>('/knowledge/ingestions?page=1&page_size=100'),
    refetchInterval: 2_000,
    refetchIntervalInBackground: true,
    staleTime: 1_000,
  })

  useEffect(() => {
    if (pendingUploads.length === 0) return
    setPendingUploads((items) => {
      const nextItems = items.filter((pending) => (
        !(ingestionJobs.data ?? []).some((job) => job.id === pending.jobId)
        && !(documents.data ?? []).some((document) => (
          document.source_path === pending.path
          && new Date(document.updated_at).getTime() >= pending.uploadedAt
        ))
      ))
      return nextItems.length === items.length ? items : nextItems
    })
  }, [documents.data, ingestionJobs.data, pendingUploads.length])

  const upload = useMutation({
    mutationFn: (files: globalThis.File[]) => {
      const form = new FormData()
      files.forEach((file) => form.append('files', file))
      return api.upload<BatchUploadResponse>('/file/upload/batch', form)
    },
    onSuccess: (result) => {
      const accepted = result.items.flatMap((item) => (
        item.accepted && item.job ? [item.job] : []
      ))
      const rejected = result.items.filter((item) => !item.accepted)
      const uploadedAt = Date.now()

      setPendingUploads((items) => [
        ...items.filter((item) => !accepted.some((stored) => stored.path === item.path)),
        ...accepted.map((stored) => ({
          jobId: stored.job_id,
          path: stored.path,
          filename: stored.filename,
          fileType: stored.file_type,
          size: stored.size,
          uploadedAt,
        })),
      ])

      setSuccess(accepted.length > 0
        ? `${accepted.length} 个文档已上传，后台正在排队入库`
        : '')
      setError(rejected.length > 0
        ? rejected.map((item) => `${item.filename}：${item.error ?? '上传失败'}`).join('；')
        : '')
      queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] })
      queryClient.invalidateQueries({ queryKey: ['knowledge-ingestions'] })
    },
    onError: (reason) => {
      setSuccess('')
      setError(reason instanceof ApiError ? reason.message : '文件上传失败')
    },
  })

  const rebuild = useMutation({
    mutationFn: (sourcePath: string) =>
      api.post<KnowledgeDocument>('/knowledge/documents/index', { source_path: sourcePath }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] }),
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '重新入库失败'),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.delete<void>(`/knowledge/documents/${id}`),
    onSuccess: (_result, id) => {
      if (selectedDocumentId === id) setSelectedDocumentId(null)
      queryClient.invalidateQueries({ queryKey: ['knowledge-documents'] })
    },
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '删除文档失败'),
  })

  const search = useMutation({
    mutationFn: (payload: { query: string; top_k: number; min_score: number }) =>
      api.post<SearchResponse>('/knowledge/search', payload),
    onSuccess: setSearchResult,
    onError: (reason) => setError(reason instanceof ApiError ? reason.message : '知识检索失败'),
  })

  const unfinishedIngestionJobs = useMemo(
    () => (ingestionJobs.data ?? []).filter((job) => job.status !== 'completed'),
    [ingestionJobs.data],
  )

  const activeIngestionJobs = useMemo(
    () => unfinishedIngestionJobs.filter((job) => ACTIVE_INGESTION_STATUSES.has(job.status)),
    [unfinishedIngestionJobs],
  )

  const visiblePendingUploads = useMemo(() => {
    const knownJobIds = new Set((ingestionJobs.data ?? []).map((job) => job.id))
    return pendingUploads.filter((pending) => (
      !knownJobIds.has(pending.jobId)
      && !(documents.data ?? []).some((document) => (
        document.source_path === pending.path
        && new Date(document.updated_at).getTime() >= pending.uploadedAt
      ))
    ))
  }, [documents.data, ingestionJobs.data, pendingUploads])

  const stats = useMemo(() => {
    const items = documents.data ?? []
    const activeJobPaths = new Set(activeIngestionJobs.map((job) => job.source_path))
    const legacyProcessing = items.filter((item) => (
      item.status !== 'completed' && !activeJobPaths.has(item.source_path)
    ))
    return {
      completed: items.filter((item) => item.status === 'completed').length,
      processing: activeIngestionJobs.length
        + legacyProcessing.length
        + visiblePendingUploads.length
        + (upload.isPending ? (upload.variables?.length ?? 0) : 0),
      chunks: items.reduce((sum, item) => sum + item.chunk_count, 0),
    }
  }, [activeIngestionJobs, documents.data, upload.isPending, upload.variables, visiblePendingUploads.length])

  const completedDocuments = useMemo(
    () => (
      documentFilterActive ? (filteredDocuments.data ?? []) : (documents.data ?? [])
    ).filter((item) => item.status === 'completed'),
    [documentFilterActive, documents.data, filteredDocuments.data],
  )
  const completedDocumentsLoading = documents.isLoading
    || (documentFilterActive && filteredDocuments.isLoading)
  const completedDocumentsError = documentFilterActive && filteredDocuments.isError
  const completedTotalPages = Math.max(
    1,
    Math.ceil(completedDocuments.length / DOCUMENTS_PER_PAGE),
  )
  const visibleCompletedDocuments = useMemo(
    () => completedDocuments.slice(
      (completedPage - 1) * DOCUMENTS_PER_PAGE,
      completedPage * DOCUMENTS_PER_PAGE,
    ),
    [completedDocuments, completedPage],
  )
  useEffect(() => {
    setCompletedPage((current) => Math.min(current, completedTotalPages))
  }, [completedTotalPages])
  const processingDocuments = useMemo(
    () => (documents.data ?? []).filter((item) => item.status !== 'completed'),
    [documents.data],
  )
  const queueOnlyIngestionJobs = useMemo(() => {
    const documentPaths = new Set(processingDocuments.map((document) => document.source_path))
    return unfinishedIngestionJobs.filter((job) => !documentPaths.has(job.source_path))
  }, [processingDocuments, unfinishedIngestionJobs])

  function handleFiles(fileList?: FileList | null) {
    const files = Array.from(fileList ?? [])
    if (files.length === 0) return
    if (files.length > MAX_BATCH_FILES) {
      setSuccess('')
      setError(`单次最多上传 ${MAX_BATCH_FILES} 个文件`)
      return
    }
    setSuccess('')
    setError('')
    upload.mutate(files)
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    search.mutate({
      query: String(form.get('query') || ''),
      top_k: Number(form.get('top_k') || 5),
      min_score: Number(form.get('min_score') || 0.2),
    })
  }

  function handleDocumentFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDocumentKeyword(documentNameInput.trim())
    setCompletedPage(1)
  }

  function clearDocumentFilters() {
    setDocumentNameInput('')
    setDocumentKeyword('')
    setDocumentFileType('all')
    setCompletedPage(1)
  }

  async function handleDocumentDownload(document: KnowledgeDocument) {
    setDownloadingDocumentId(document.id)
    setError('')
    try {
      await downloadKnowledgeFile(document.id, document.filename)
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : '文件下载失败')
    } finally {
      setDownloadingDocumentId(null)
    }
  }

  function renderDocument(document: KnowledgeDocument) {
    const status = statusCopy[document.status]
    const showActions = document.status !== 'indexing'
    const canPreview = document.status === 'completed'
    return (
      <div
        className={`document-row${document.status === 'indexing' ? ' processing' : ''}${canPreview ? ' is-previewable' : ''}`}
        key={document.id}
        role={canPreview ? 'button' : undefined}
        tabIndex={canPreview ? 0 : undefined}
        aria-label={canPreview ? `查看 ${document.filename} 详情` : undefined}
        onClick={canPreview ? () => setSelectedDocumentId(document.id) : undefined}
        onKeyDown={canPreview ? (event) => {
          if (event.target !== event.currentTarget) return
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setSelectedDocumentId(document.id)
          }
        } : undefined}
      >
        <div className="document-icon"><DocumentIcon type={document.file_type} /></div>
        <div className="document-name">
          <strong>{document.filename}</strong>
          <span>
            {document.status === 'completed' ? `${document.chunk_count} 个分块　` : ''}
            {new Date(document.updated_at).toLocaleString('zh-CN')}
          </span>
          {document.status === 'indexing' && <span className="document-progress"><i /></span>}
          {document.error_message && <small>{document.error_message}</small>}
        </div>
        <Badge color={status.color} variant="soft">{status.label}</Badge>
        {showActions && (
          <div className="row-actions" onClick={(event) => event.stopPropagation()}>
            {canPreview && (
              <IconButton
                variant="ghost"
                color="gray"
                aria-label={`下载 ${document.filename}`}
                title="下载原文件"
                loading={downloadingDocumentId === document.id}
                onClick={() => handleDocumentDownload(document)}
              >
                <DownloadSimple />
              </IconButton>
            )}
            <IconButton
              variant="ghost"
              color="gray"
              aria-label="重新入库"
              loading={rebuild.isPending}
              onClick={() => rebuild.mutate(document.source_path)}
            >
              <ArrowClockwise />
            </IconButton>
            <AlertDialog.Root>
              <AlertDialog.Trigger>
                <IconButton variant="ghost" color="red" aria-label="删除文档"><Trash /></IconButton>
              </AlertDialog.Trigger>
              <AlertDialog.Content maxWidth="420px">
                <AlertDialog.Title>删除 {document.filename}？</AlertDialog.Title>
                <AlertDialog.Description>文档和全部向量分块都会删除，已有回答仍保留引用快照。</AlertDialog.Description>
                <div className="dialog-actions">
                  <AlertDialog.Cancel><Button variant="soft" color="gray">取消</Button></AlertDialog.Cancel>
                  <AlertDialog.Action><Button color="red" onClick={() => remove.mutate(document.id)}>确认删除</Button></AlertDialog.Action>
                </div>
              </AlertDialog.Content>
            </AlertDialog.Root>
          </div>
        )}
      </div>
    )
  }

  function renderIngestionJob(job: KnowledgeIngestionJob) {
    if (job.status === 'completed') return null
    const copy = ingestionStatusCopy[job.status]
    const isActive = ACTIVE_INGESTION_STATUSES.has(job.status)
    return (
      <div className={`document-row${isActive ? ' processing' : ''}`} key={job.id}>
        <div className="document-icon"><DocumentIcon type={job.file_type} /></div>
        <div className="document-name">
          <strong>{job.filename}</strong>
          <span>
            {copy.detail}　{new Date(job.updated_at).toLocaleString('zh-CN')}
          </span>
          {isActive && <span className="document-progress queued"><i /></span>}
          {job.error_message && <small>{job.error_message}</small>}
        </div>
        <Badge color={copy.color} variant="soft">{copy.label}</Badge>
      </div>
    )
  }

  return (
    <div className="page-container">
      <PageHeader
        eyebrow="KNOWLEDGE OPERATIONS"
        title="知识库"
        description="管理共享资料，查看解析状态，并验证向量检索结果。"
        action={<Button onClick={() => fileInput.current?.click()}><CloudArrowUp /> 上传文档</Button>}
      />
      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        accept=".pdf,.docx,.txt,.xlsx,.png,.jpg,.jpeg,.webp"
        onChange={(event) => {
          handleFiles(event.target.files)
          event.target.value = ''
        }}
      />

      <div className="metric-strip">
        <div><span>已入库文档</span><strong>{stats.completed}</strong></div>
        <div><span>正在入库</span><strong>{stats.processing}</strong></div>
        <div><span>向量分块</span><strong>{stats.chunks}</strong></div>
      </div>

      {error && <InlineError message={error} />}
      {documents.isError && <InlineError message="文档状态同步失败，系统会继续自动重试。" />}
      {ingestionJobs.isError && <InlineError message="入库任务同步失败，系统会继续自动重试。" />}
      {success && <Callout.Root color="green"><Callout.Text>{success}</Callout.Text></Callout.Root>}

      <Tabs.Root defaultValue="documents" className="workspace-tabs">
        <Tabs.List>
          <Tabs.Trigger value="documents"><BookOpenText />文档管理</Tabs.Trigger>
          <Tabs.Trigger value="search"><MagnifyingGlass />检索测试</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="documents">
          <div
            className={`upload-dropzone${upload.isPending ? ' uploading' : ''}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              handleFiles(event.dataTransfer.files)
            }}
          >
            <CloudArrowUp weight="duotone" />
            <div>
              <strong>{upload.isPending ? '正在批量上传文档' : '拖放一个或多个文件到这里'}</strong>
              <span>一次最多 20 个文件，支持 PDF、DOCX、TXT、XLSX、PNG、JPG 和 WEBP，单个不超过 50 MB</span>
            </div>
            <Button variant="soft" color="gray" onClick={() => fileInput.current?.click()} disabled={upload.isPending}>
              选择文件
            </Button>
          </div>

          <section className="content-section processing-section">
            <SectionHeader
              icon={<ArrowClockwise />}
              title="正在入库"
              description="上传、解析、文本切分和向量写入状态"
            />
            {upload.isPending
            || visiblePendingUploads.length > 0
            || queueOnlyIngestionJobs.length > 0
            || processingDocuments.length > 0 ? (
              <div className="document-list">
                {upload.isPending && upload.variables.map((file) => (
                  <div className="document-row processing pending-document" key={`${file.name}-${file.lastModified}`}>
                    <div className="document-icon"><DocumentIcon type={uploadFileType(file.name)} /></div>
                    <div className="document-name">
                      <strong>{file.name}</strong>
                      <span>正在上传文件</span>
                      <span className="document-progress"><i /></span>
                    </div>
                    <Badge color="blue" variant="soft">上传中</Badge>
                  </div>
                ))}
                {visiblePendingUploads.map((pending) => (
                  <div className="document-row processing pending-document" key={pending.path}>
                    <div className="document-icon"><DocumentIcon type={pending.fileType} /></div>
                    <div className="document-name">
                      <strong>{pending.filename}</strong>
                      <span>{Math.max(1, Math.round(pending.size / 1024))} KB　等待后台任务接收</span>
                      <span className="document-progress queued"><i /></span>
                    </div>
                    <Badge color="amber" variant="soft">等待处理</Badge>
                  </div>
                ))}
                {queueOnlyIngestionJobs.map(renderIngestionJob)}
                {processingDocuments.map(renderDocument)}
              </div>
            ) : (
              <div className="pipeline-empty">
                <span>当前没有文档正在入库</span>
                <small>新上传的文档会立即显示在这里</small>
              </div>
            )}
          </section>

          <section className="content-section">
            <SectionHeader
              icon={<BookOpenText />}
              title="已入库文档"
              description="这些文档已经可以用于知识问答和检索"
              meta={documentFilterActive ? `找到 ${completedDocuments.length} 份` : `${completedDocuments.length} 份可检索`}
            />
            <form className="document-filter-bar" onSubmit={handleDocumentFilter} onKeyDown={submitFormOnEnter}>
              <TextField.Root
                className="document-filter-search"
                value={documentNameInput}
                onChange={(event) => setDocumentNameInput(event.target.value)}
                placeholder="按文件名查找"
                aria-label="按文件名查找已入库文档"
              >
                <TextField.Slot><MagnifyingGlass /></TextField.Slot>
              </TextField.Root>
              <Select.Root
                value={documentFileType}
                onValueChange={(value) => {
                  setDocumentFileType(value)
                  setCompletedPage(1)
                }}
              >
                <Select.Trigger aria-label="按文件类型筛选" />
                <Select.Content position="popper" sideOffset={6}>
                  {DOCUMENT_TYPE_OPTIONS.map((option) => (
                    <Select.Item key={option.value} value={option.value}>{option.label}</Select.Item>
                  ))}
                </Select.Content>
              </Select.Root>
              <div className="document-filter-actions">
                <Button type="submit" size="2"><MagnifyingGlass />查找</Button>
                {canClearDocumentFilters && (
                  <Button type="button" size="2" variant="soft" color="gray" onClick={clearDocumentFilters}>清除</Button>
                )}
              </div>
            </form>
            {completedDocumentsError ? (
              <InlineError message="文档筛选失败，请稍后重试。" />
            ) : completedDocumentsLoading ? <ListSkeleton rows={5} /> : completedDocuments.length === 0 ? (
              <EmptyState
                icon={<FilePdf weight="duotone" />}
                title={documentFilterActive ? '没有匹配的文档' : '还没有已入库文档'}
                description={documentFilterActive
                  ? '换个文件名关键词或文件类型再试一次。'
                  : '文档处理完成后会自动移动到这里，无需刷新页面。'}
                action={documentFilterActive
                  ? { label: '清除筛选', onClick: clearDocumentFilters }
                  : { label: '上传文档', onClick: () => fileInput.current?.click() }}
              />
            ) : (
              <>
                <div className="document-list">
                  {visibleCompletedDocuments.map(renderDocument)}
                </div>
                <div className="pagination document-pagination">
                  <Button
                    variant="soft"
                    color="gray"
                    disabled={completedPage <= 1}
                    onClick={() => setCompletedPage((value) => value - 1)}
                  >
                    上一页
                  </Button>
                  <span>第 {completedPage} / {completedTotalPages} 页，每页 {DOCUMENTS_PER_PAGE} 份</span>
                  <Button
                    variant="soft"
                    color="gray"
                    disabled={completedPage >= completedTotalPages}
                    onClick={() => setCompletedPage((value) => value + 1)}
                  >
                    下一页
                  </Button>
                </div>
              </>
            )}
          </section>
        </Tabs.Content>
        <Tabs.Content value="search">
          <section className="search-workbench">
            <form onSubmit={handleSearch} onKeyDown={submitFormOnEnter}>
              <label className="field-block search-query"><span>检索问题</span><TextField.Root name="query" size="3" required placeholder="输入一段要检索的内容"><TextField.Slot><MagnifyingGlass /></TextField.Slot></TextField.Root></label>
              <label className="field-block"><span>返回数量</span><TextField.Root name="top_k" type="number" defaultValue="5" min="1" max="50" /></label>
              <label className="field-block"><span>最低相关度</span><TextField.Root name="min_score" type="number" defaultValue="0.2" min="-1" max="1" step="0.05" /></label>
              <Button type="submit" loading={search.isPending}>开始检索</Button>
            </form>
            {!searchResult ? (
              <EmptyState icon={<MagnifyingGlass weight="duotone" />} title="验证知识检索" description="这里展示原始向量命中结果，便于调整切分和相关度阈值。" />
            ) : searchResult.results.length === 0 ? (
              <EmptyState icon={<MagnifyingGlass />} title="没有找到相关内容" description="尝试降低相关度阈值，或换一种方式描述问题。" />
            ) : (
              <div className="search-results">
                {searchResult.results.map((result, index) => (
                  <article key={result.chunk_id}>
                    <header><span>命中 {index + 1}</span><strong>{Math.round(result.score * 100)}%</strong></header>
                    <h3>{result.filename}</h3>
                    <p>{result.content}</p>
                    <small>分块 {result.chunk_index + 1}{result.metadata.page ? `，第 ${String(result.metadata.page)} 页` : ''}</small>
                  </article>
                ))}
              </div>
            )}
          </section>
        </Tabs.Content>
      </Tabs.Root>
      <KnowledgeDocumentDrawer
        documentId={selectedDocumentId}
        onOpenChange={(open) => {
          if (!open) setSelectedDocumentId(null)
        }}
      />
    </div>
  )
}

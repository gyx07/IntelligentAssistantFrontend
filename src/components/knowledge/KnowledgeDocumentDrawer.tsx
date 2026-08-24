import { useEffect, useState } from 'react'
import {
  DownloadSimple,
  File,
  FileDoc,
  FilePdf,
  Image as ImageIcon,
  X,
} from '@phosphor-icons/react'
import { Badge, Button, Dialog, IconButton } from '@radix-ui/themes'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api, ApiError } from '../../lib/api'
import {
  downloadKnowledgeFile,
  fetchKnowledgeFile,
} from '../../lib/knowledgeFiles'
import type {
  KnowledgeDocumentDetail,
  KnowledgeDocumentPreview,
  KnowledgePreviewChunk,
} from '../../types/api'

interface KnowledgeDocumentDrawerProps {
  documentId: string | null
  onOpenChange: (open: boolean) => void
}

const statusCopy = {
  indexing: { label: '解析中', color: 'amber' as const },
  completed: { label: '已入库', color: 'jade' as const },
  failed: { label: '入库失败', color: 'red' as const },
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function DetailIcon({ fileType }: { fileType: string }) {
  const type = fileType.toLowerCase()
  if (type === 'pdf') return <FilePdf weight="duotone" />
  if (type === 'docx') return <FileDoc weight="duotone" />
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(type)) {
    return <ImageIcon weight="duotone" />
  }
  return <File weight="duotone" />
}

function previewLabel(chunk: KnowledgePreviewChunk) {
  const { metadata } = chunk
  if (metadata.sheet) {
    const rows = metadata.row_start && metadata.row_end
      ? ` · 第 ${String(metadata.row_start)} 至 ${String(metadata.row_end)} 行`
      : ''
    return `${String(metadata.sheet)}${rows}`
  }
  if (metadata.page) return `第 ${String(metadata.page)} 页`
  return `正文分块 ${chunk.chunk_index + 1}`
}

function ParsedPreview({ documentId }: { documentId: string }) {
  const preview = useInfiniteQuery({
    queryKey: ['knowledge-document-preview', documentId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api.get<KnowledgeDocumentPreview>(
      `/knowledge/documents/${documentId}/preview?page=${pageParam}&page_size=30`,
    ),
    getNextPageParam: (lastPage) => (
      lastPage.page * lastPage.page_size < lastPage.total
        ? lastPage.page + 1
        : undefined
    ),
  })
  const chunks = preview.data?.pages.flatMap((page) => page.items) ?? []

  if (preview.isLoading) {
    return <div className="knowledge-preview-state">正在读取已解析正文…</div>
  }
  if (preview.isError) {
    return (
      <div className="knowledge-preview-state is-error">
        <strong>正文加载失败</strong>
        <span>{preview.error instanceof ApiError ? preview.error.message : '请稍后重试'}</span>
        <Button variant="soft" color="gray" onClick={() => preview.refetch()}>重新加载</Button>
      </div>
    )
  }
  if (chunks.length === 0) {
    return <div className="knowledge-preview-state">该文档没有可展示的解析正文。</div>
  }

  return (
    <div className="knowledge-parsed-preview">
      <div className="knowledge-preview-note">
        当前展示入库时保存的解析正文；原文件排版请通过右上角下载查看。
      </div>
      {chunks.map((chunk) => (
        <article key={chunk.chunk_index}>
          <span>{previewLabel(chunk)}</span>
          <pre>{chunk.content}</pre>
        </article>
      ))}
      {preview.hasNextPage && (
        <Button
          className="knowledge-preview-more"
          variant="soft"
          color="gray"
          loading={preview.isFetchingNextPage}
          onClick={() => preview.fetchNextPage()}
        >
          继续加载正文
        </Button>
      )}
    </div>
  )
}

function OriginalFilePreview({ detail }: { detail: KnowledgeDocumentDetail }) {
  const file = useQuery({
    queryKey: ['knowledge-document-file', detail.id],
    queryFn: () => fetchKnowledgeFile(detail.id),
    staleTime: 60_000,
  })
  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!file.data) {
      setObjectUrl(null)
      return undefined
    }
    const nextObjectUrl = URL.createObjectURL(file.data)
    setObjectUrl(nextObjectUrl)
    return () => URL.revokeObjectURL(nextObjectUrl)
  }, [file.data])

  if (file.isLoading) {
    return <div className="knowledge-preview-state">正在安全加载原文件…</div>
  }
  if (file.isError || !objectUrl) {
    return (
      <div className="knowledge-preview-state is-error">
        <strong>原文件加载失败</strong>
        <span>{file.error instanceof ApiError ? file.error.message : '请稍后重试'}</span>
        <Button variant="soft" color="gray" onClick={() => file.refetch()}>重新加载</Button>
      </div>
    )
  }
  if (detail.preview_kind === 'image') {
    return (
      <div className="knowledge-image-preview">
        <img src={objectUrl} alt={`${detail.filename} 在线预览`} />
      </div>
    )
  }
  return (
    <div className="knowledge-pdf-preview">
      <iframe src={objectUrl} title={`${detail.filename} 在线预览`} />
    </div>
  )
}

export function KnowledgeDocumentDrawer({
  documentId,
  onOpenChange,
}: KnowledgeDocumentDrawerProps) {
  const [downloadError, setDownloadError] = useState('')
  const [downloading, setDownloading] = useState(false)
  const detail = useQuery({
    queryKey: ['knowledge-document-detail', documentId],
    queryFn: () => api.get<KnowledgeDocumentDetail>(
      `/knowledge/documents/${documentId}`,
    ),
    enabled: Boolean(documentId),
  })

  useEffect(() => {
    setDownloadError('')
  }, [documentId])

  async function handleDownload() {
    if (!detail.data) return
    setDownloading(true)
    setDownloadError('')
    try {
      await downloadKnowledgeFile(detail.data.id, detail.data.filename)
    } catch (reason) {
      setDownloadError(reason instanceof ApiError ? reason.message : '文件下载失败')
    } finally {
      setDownloading(false)
    }
  }

  const status = detail.data ? statusCopy[detail.data.status] : null

  return (
    <Dialog.Root open={Boolean(documentId)} onOpenChange={onOpenChange}>
      <Dialog.Content className="knowledge-document-drawer">
        <header className="knowledge-drawer-header">
          <div className="knowledge-drawer-title">
            <span><DetailIcon fileType={detail.data?.file_type ?? ''} /></span>
            <div>
              <Dialog.Title>{detail.data?.filename ?? '文档详情'}</Dialog.Title>
              <Dialog.Description>
                查看文档详情、在线预览并下载原始文件。
              </Dialog.Description>
            </div>
          </div>
          <div className="knowledge-drawer-actions">
            <Button
              variant="soft"
              color="gray"
              disabled={!detail.data}
              loading={downloading}
              onClick={handleDownload}
            >
              <DownloadSimple />下载原文件
            </Button>
            <Dialog.Close>
              <IconButton variant="ghost" color="gray" aria-label="关闭文档详情">
                <X />
              </IconButton>
            </Dialog.Close>
          </div>
        </header>

        {detail.data && status && (
          <div className="knowledge-drawer-meta">
            <Badge color={status.color} variant="soft">{status.label}</Badge>
            <span>{detail.data.file_type.toUpperCase()}</span>
            <span>{formatFileSize(detail.data.file_size)}</span>
            <span>{detail.data.chunk_count} 个分块</span>
            <span>更新于 {new Date(detail.data.updated_at).toLocaleString('zh-CN')}</span>
          </div>
        )}

        <main className="knowledge-drawer-preview">
          {detail.isLoading ? (
            <div className="knowledge-preview-state">正在加载文档详情…</div>
          ) : detail.isError ? (
            <div className="knowledge-preview-state is-error">
              <strong>文档详情加载失败</strong>
              <span>{detail.error instanceof ApiError ? detail.error.message : '请稍后重试'}</span>
              <Button variant="soft" color="gray" onClick={() => detail.refetch()}>重新加载</Button>
            </div>
          ) : detail.data?.preview_kind === 'pdf' || detail.data?.preview_kind === 'image' ? (
            <OriginalFilePreview detail={detail.data} />
          ) : detail.data?.preview_kind === 'parsed' || detail.data?.preview_kind === 'text' ? (
            <ParsedPreview documentId={detail.data.id} />
          ) : (
            <div className="knowledge-preview-state">
              该类型暂不支持在线查看，请下载原文件后打开。
            </div>
          )}
        </main>

        {downloadError && <div className="knowledge-drawer-error">{downloadError}</div>}
      </Dialog.Content>
    </Dialog.Root>
  )
}

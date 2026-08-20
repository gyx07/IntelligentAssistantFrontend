import { FileText, X } from '@phosphor-icons/react'
import { IconButton } from '@radix-ui/themes'
import type { RagSource } from '../../types/api'

export function SourcePanel({ source, onClose }: { source: RagSource; onClose: () => void }) {
  const page = source.source_metadata.page
  return (
    <aside className="source-panel">
      <header>
        <div className="source-panel-title"><FileText weight="duotone" /><span>引用 [{source.citation_index}]</span></div>
        <IconButton variant="ghost" color="gray" onClick={onClose} aria-label="关闭来源"><X /></IconButton>
      </header>
      <div className="source-file">
        <strong>{source.filename}</strong>
        <span>{page ? `第 ${String(page)} 页` : `分块 ${source.chunk_index + 1}`}</span>
      </div>
      <div className="source-score">
        <span>相关度</span>
        <strong>{Math.round(source.score * 100)}%</strong>
      </div>
      <blockquote>{source.content_excerpt}</blockquote>
      <p className="source-path">{source.source_path}</p>
    </aside>
  )
}


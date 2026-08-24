import { FileText, Hash, LinkSimple, Stack, X } from '@phosphor-icons/react'
import { IconButton } from '@radix-ui/themes'
import type { RagSource } from '../../types/api'

export function SourcePanel({ source, onClose }: { source: RagSource; onClose: () => void }) {
  const page = source.source_metadata.page
  const extension = source.filename.split('.').pop()?.toUpperCase() || 'FILE'
  return (
    <aside className="source-panel">
      <header>
        <div className="source-panel-title"><FileText weight="duotone" /><span>来源详情</span></div>
        <IconButton variant="ghost" color="gray" onClick={onClose} aria-label="关闭来源"><X /></IconButton>
      </header>
      <div className="source-reference-label">
        <span>引用 {source.citation_index}</span>
        <strong>{Math.round(source.score * 100)}%</strong>
      </div>
      <div className="source-file-card">
        <span className="source-file-icon"><FileText weight="duotone" /></span>
        <div>
          <strong>{source.filename}</strong>
          <span>{extension} 文档</span>
        </div>
      </div>
      <div className="source-facts">
        <div><Hash /><span>位置</span><strong>{page ? `第 ${String(page)} 页` : `分块 ${source.chunk_index + 1}`}</strong></div>
        <div><Stack /><span>相似度</span><strong>{Math.round(source.score * 100)}%</strong></div>
      </div>
      <section className="source-excerpt">
        <h3>匹配内容</h3>
        <blockquote>{source.content_excerpt}</blockquote>
      </section>
      <div className="source-location">
        <LinkSimple />
        <div><span>文件位置</span><p>{source.source_path}</p></div>
      </div>
    </aside>
  )
}

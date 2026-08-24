import {
  Brain,
  Check,
  Copy,
  FileText,
  Square,
  User,
  WarningCircle,
} from '@phosphor-icons/react'
import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { RagMessage, RagSource } from '../../types/api'
import { GeneratedImageCard } from './GeneratedImageCard'

const GENERAL_KNOWLEDGE_NOTICE = (
  '知识库未检索到足够相关资料。以下回答来自通用大模型知识，不代表知识库内容。'
)

function getNodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(getNodeText).join('')
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return getNodeText(node.props.children)
  }
  return ''
}

async function writeClipboard(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error('浏览器未允许复制')
}

function CopyButton({
  text,
  label,
  compact = false,
}: {
  text: string
  label: string
  compact?: boolean
}) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
  }, [])

  async function copy() {
    try {
      await writeClipboard(text)
      setState('copied')
    } catch {
      setState('failed')
    }
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setState('idle'), 1800)
  }

  const buttonLabel = state === 'copied'
    ? '已复制'
    : state === 'failed' ? '复制失败' : label

  return (
    <button
      type="button"
      className={`copy-button${compact ? ' compact' : ''}${state === 'copied' ? ' copied' : ''}`}
      onClick={copy}
      aria-label={buttonLabel}
      title={buttonLabel}
    >
      {state === 'copied' ? <Check weight="bold" /> : <Copy />}
      <span>{buttonLabel}</span>
    </button>
  )
}

function MarkdownCodeBlock({ children }: { children?: ReactNode }) {
  const codeElement = Children.toArray(children).find((child) => isValidElement(child))
  const className = isValidElement<{ className?: string }>(codeElement)
    ? codeElement.props.className ?? ''
    : ''
  const language = className.match(/language-([\w-]+)/)?.[1]
  const code = getNodeText(children).replace(/\n$/, '')

  return (
    <div className="code-block-shell">
      <div className="code-block-toolbar">
        <span>{language || '代码'}</span>
        <CopyButton text={code} label="复制代码" compact />
      </div>
      <pre>{children}</pre>
    </div>
  )
}

export function MessageBubble({
  message,
  onSourceSelect,
}: {
  message: RagMessage
  onSourceSelect: (source: RagSource) => void
}) {
  const assistant = message.role === 'assistant'
  const stopped = message.status === 'cancelled'
  const usesGeneralKnowledge = assistant && message.content.startsWith(GENERAL_KNOWLEDGE_NOTICE)
  const visibleContent = usesGeneralKnowledge
    ? message.content.slice(GENERAL_KNOWLEDGE_NOTICE.length).trimStart()
    : message.content
  const sourceGroups = Array.from(
    message.sources.reduce((groups, source) => {
      const items = groups.get(source.filename) ?? []
      items.push(source)
      groups.set(source.filename, items)
      return groups
    }, new Map<string, RagSource[]>()),
  )
  const fallback = message.status === 'waiting_approval'
    ? '等待你确认项目变更后继续回答'
    : message.status === 'generating'
    ? message.assets.some((asset) => asset.status === 'generating')
      ? '正在生成图片'
      : usesGeneralKnowledge ? '正在生成通用回答' : '正在查阅知识库'
    : stopped ? '本次回答已停止生成。' : '回答生成失败'
  const showThinking = assistant
    && message.status === 'generating'
    && !visibleContent
    && !message.assets.some((asset) => asset.status === 'generating')

  return (
    <article className={`message-row ${assistant ? 'assistant' : 'user'}`}>
      <div className="message-avatar">
        {assistant ? <Brain weight="duotone" /> : <User weight="duotone" />}
      </div>
      <div className="message-content">
        <div className="message-author">{assistant ? '知序助手' : '你'}</div>
        {usesGeneralKnowledge && (
          <div className="knowledge-origin-note">
            <WarningCircle weight="duotone" />
            <div>
              <strong>通用模型知识</strong>
              <span>知识库没有匹配资料，请对重要信息进一步核验。</span>
            </div>
          </div>
        )}
        {showThinking ? (
          <div className="ai-thinking" role="status" aria-live="polite">
            <span className="ai-thinking-mark"><Brain weight="duotone" /></span>
            <span>正在分析问题与相关资料</span>
            <i /><i /><i />
          </div>
        ) : (
          <div className={`message-text${['generating', 'waiting_approval'].includes(message.status) ? ' generating' : ''}`}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              skipHtml
              components={{
                a: ({ children, href }) => (
                  <a href={href} target="_blank" rel="noreferrer">{children}</a>
                ),
                pre: ({ children }) => <MarkdownCodeBlock>{children}</MarkdownCodeBlock>,
              }}
            >
              {visibleContent || fallback}
            </ReactMarkdown>
          </div>
        )}
        {message.assets.length > 0 && (
          <div className="generated-image-list" aria-label="生成图片">
            {message.assets.map((asset) => (
              <GeneratedImageCard key={asset.id} asset={asset} />
            ))}
          </div>
        )}
        {stopped && visibleContent && (
          <div className="message-stopped" role="status">
            <Square weight="fill" />
            <span>已停止生成，上方内容已保留。</span>
          </div>
        )}
        {message.error_message && <p className="message-error">{message.error_message}</p>}
        {sourceGroups.length > 0 && (
          <div className="citation-list" aria-label="回答来源">
            <div className="citation-heading">
              <FileText />
              <span>参考资料</span>
              <small>{message.sources.length} 个相关片段</small>
            </div>
            {sourceGroups.map(([filename, sources]) => (
              <div className="citation-file" key={filename}>
                <span title={filename}>{filename}</span>
                <div>
                  {sources.map((source) => (
                    <button
                      key={`${source.citation_index}-${source.chunk_id}`}
                      type="button"
                      title={`查看引用 [${source.citation_index}]`}
                      onClick={() => onSourceSelect(source)}
                    >
                      [{source.citation_index}]
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {assistant && (message.status === 'completed' || stopped) && visibleContent && (
          <div className="message-actions" aria-label="回答操作">
            <CopyButton text={visibleContent} label="复制回答" />
          </div>
        )}
        {assistant && message.status === 'completed' && message.total_tokens !== null && (
          <div className="message-meta">
            <span>{message.model}</span>
            <span>{message.total_tokens} tokens</span>
            <span>{message.latency_ms ?? 0} ms</span>
          </div>
        )}
      </div>
    </article>
  )
}

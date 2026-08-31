import { Check, Copy } from '@phosphor-icons/react'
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

export function CopyButton({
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

export function MarkdownContent({ content, className }: { content: string; className: string }) {
  return (
    <div className={className}>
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
        {content}
      </ReactMarkdown>
    </div>
  )
}

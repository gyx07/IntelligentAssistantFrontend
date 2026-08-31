import { CaretDown, CaretUp } from '@phosphor-icons/react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { MarkdownContent } from '../common/MarkdownContent'

const COLLAPSED_HEIGHT = 420

function likelyNeedsCollapse(content: string) {
  return content.length > 700 || content.split(/\r?\n/).length > 14
}

export function SocialPostContent({ content }: { content: string }) {
  const contentId = useId()
  const renderedRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [collapsible, setCollapsible] = useState(() => likelyNeedsCollapse(content))

  useLayoutEffect(() => {
    const rendered = renderedRef.current
    if (!rendered) return

    setExpanded(false)
    const measure = () => {
      setCollapsible(rendered.scrollHeight > COLLAPSED_HEIGHT + 1)
    }
    measure()

    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(rendered)
    return () => observer.disconnect()
  }, [content])

  const collapsed = collapsible && !expanded

  return (
    <div className="social-post-content">
      <div
        id={contentId}
        className={`social-post-content-frame${collapsed ? ' is-collapsed' : ''}`}
      >
        <div ref={renderedRef}>
          <MarkdownContent className="social-post-markdown" content={content} />
        </div>
      </div>
      {collapsible && (
        <button
          type="button"
          className="social-post-expand"
          aria-controls={contentId}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? <CaretUp weight="bold" /> : <CaretDown weight="bold" />}
          {expanded ? '收起内容' : '展开全文'}
        </button>
      )}
    </div>
  )
}

import {
  ArrowUp,
  ImageSquare,
  LinkSimple,
  Paperclip,
  PencilSimple,
  X,
} from '@phosphor-icons/react'
import { Avatar, Dialog } from '@radix-ui/themes'
import { lazy, Suspense, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useToast } from '../../contexts/ToastContext'
import type { User } from '../../types/api'

const SocialRichTextEditor = lazy(async () => {
  const module = await import('./SocialRichTextEditor')
  return { default: module.SocialRichTextEditor }
})

interface ComposerImage {
  file: File
  previewUrl: string
}

interface SocialComposerProps {
  open: boolean
  user: User | null
  onOpenChange: (open: boolean) => void
  onPublish: (payload: {
    content: string | null
    linkUrl: string | null
    files: File[]
  }) => Promise<unknown>
}

const MAX_IMAGES = 9
const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MAX_CONTENT_LENGTH = 2000
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function SocialComposer({ open, user, onOpenChange, onPublish }: SocialComposerProps) {
  const { showToast } = useToast()
  const [content, setContent] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [showLink, setShowLink] = useState(false)
  const [images, setImages] = useState<ComposerImage[]>([])
  const [publishing, setPublishing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const previewUrls = useRef(new Set<string>())

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url))
    previewUrls.current.clear()
  }, [])

  function selectImages(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!selected.length) return

    const remaining = MAX_IMAGES - images.length
    if (remaining <= 0) {
      showToast({ title: '最多添加 9 张图片' })
      return
    }
    const accepted = selected.filter((file) => {
      if (!ACCEPTED_TYPES.has(file.type)) {
        showToast({ title: '图片格式不支持', description: '请选择 JPG、PNG 或 WEBP 图片。' })
        return false
      }
      if (file.size > MAX_IMAGE_BYTES) {
        showToast({ title: '图片过大', description: '单张图片不能超过 10 MB。' })
        return false
      }
      return true
    }).slice(0, remaining)

    const nextImages = accepted.map((file) => {
      const previewUrl = URL.createObjectURL(file)
      previewUrls.current.add(previewUrl)
      return { file, previewUrl }
    })
    setImages((current) => [...current, ...nextImages])
    if (accepted.length < selected.length && selected.length > remaining) {
      showToast({ title: '已保留前 9 张图片' })
    }
  }

  function removeImage(previewUrl: string) {
    URL.revokeObjectURL(previewUrl)
    previewUrls.current.delete(previewUrl)
    setImages((current) => current.filter((item) => item.previewUrl !== previewUrl))
  }

  async function publish() {
    const normalizedContent = content.trim()
    const normalizedLink = linkUrl.trim()
    if (!normalizedContent && !normalizedLink && images.length === 0) {
      showToast({ title: '先写点内容或添加图片' })
      return
    }
    if (content.length > MAX_CONTENT_LENGTH) {
      showToast({ title: '动态内容过长', description: `请将正文控制在 ${MAX_CONTENT_LENGTH} 个字符以内。` })
      return
    }
    setPublishing(true)
    try {
      await onPublish({
        content: normalizedContent || null,
        linkUrl: normalizedLink || null,
        files: images.map((item) => item.file),
      })
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrls.current.clear()
      setContent('')
      setLinkUrl('')
      setShowLink(false)
      setImages([])
      onOpenChange(false)
    } finally {
      setPublishing(false)
    }
  }

  const displayName = user?.real_name || user?.display_name || '我'
  const contentTooLong = content.length > MAX_CONTENT_LENGTH
  const canPublish = Boolean(content.trim() || linkUrl.trim() || images.length) && !contentTooLong

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!publishing) onOpenChange(nextOpen)
      }}
    >
      <Dialog.Content className="social-composer social-composer-dialog" maxWidth="720px">
        <header className="social-composer-dialog-header">
          <span><PencilSimple weight="duotone" /></span>
          <div>
            <Dialog.Title>发布动态</Dialog.Title>
            <Dialog.Description>分享文字、图片或链接，发布后所有用户都能看到。</Dialog.Description>
          </div>
          <Dialog.Close>
            <button type="button" aria-label="关闭发布窗口" disabled={publishing}><X /></button>
          </Dialog.Close>
        </header>

      <div className="social-composer-identity">
        <Avatar
          radius="full"
          size="3"
          src={user?.avatar_url || undefined}
          fallback={displayName.slice(0, 2)}
        />
        <div>
          <strong>{displayName}</strong>
          <span>正在发布到动态广场</span>
        </div>
      </div>

      <Suspense
        fallback={(
          <div className="social-rich-editor-loading" role="status">
            <i /><span>正在加载编辑器</span>
          </div>
        )}
      >
        <SocialRichTextEditor
          value={content}
          disabled={publishing}
          onChange={setContent}
          onSubmitShortcut={() => { if (!publishing) void publish() }}
        />
      </Suspense>

      {images.length > 0 && (
        <div className="social-composer-images" aria-label="待发布图片">
          {images.map((item, index) => (
            <figure key={item.previewUrl}>
              <img src={item.previewUrl} alt={`待发布图片 ${index + 1}`} />
              <button
                type="button"
                aria-label={`移除第 ${index + 1} 张图片`}
                disabled={publishing}
                onClick={() => removeImage(item.previewUrl)}
              >
                <X weight="bold" />
              </button>
            </figure>
          ))}
        </div>
      )}

      {showLink && (
        <label className="social-link-field">
          <LinkSimple weight="bold" />
          <input
            type="url"
            value={linkUrl}
            maxLength={2048}
            placeholder="粘贴 http:// 或 https:// 链接"
            disabled={publishing}
            autoFocus
            onChange={(event) => setLinkUrl(event.target.value)}
          />
          <button
            type="button"
            aria-label="移除链接"
            disabled={publishing}
            onClick={() => {
              setLinkUrl('')
              setShowLink(false)
            }}
          >
            <X />
          </button>
        </label>
      )}

      <footer className="social-composer-footer">
        <div>
          <button
            type="button"
            title="添加图片"
            disabled={publishing || images.length >= MAX_IMAGES}
            onClick={() => inputRef.current?.click()}
          >
            <ImageSquare weight="duotone" />
            <span>图片</span>
          </button>
          <button
            type="button"
            title="添加链接"
            className={showLink ? 'active' : ''}
            disabled={publishing}
            onClick={() => setShowLink((value) => !value)}
          >
            <Paperclip weight="duotone" />
            <span>链接</span>
          </button>
          <small className={contentTooLong ? 'over-limit' : ''}>
            {content.length}/{MAX_CONTENT_LENGTH}&nbsp;&nbsp;Ctrl/⌘ + Enter
          </small>
        </div>
        <button
          type="button"
          className="social-publish-button"
          disabled={!canPublish || publishing}
          onClick={() => void publish()}
        >
          {publishing ? <i aria-hidden="true" /> : <ArrowUp weight="bold" />}
          {publishing ? '正在发布' : '发布'}
        </button>
      </footer>
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        tabIndex={-1}
        onChange={selectImages}
      />
      </Dialog.Content>
    </Dialog.Root>
  )
}

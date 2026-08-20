import {
  ArrowsOut,
  DownloadSimple,
  ImageSquare,
  SpinnerGap,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { Dialog, IconButton } from '@radix-ui/themes'
import { useEffect, useState } from 'react'
import { apiFetch } from '../../lib/api'
import type { RagMessageAsset } from '../../types/api'

function formatBytes(value: number | null) {
  if (value === null) return ''
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`
  return `${(value / 1024 / 1024).toFixed(1)} MB`
}

export function GeneratedImageCard({ asset }: { asset: RagMessageAsset }) {
  const [imageUrl, setImageUrl] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    if (asset.status !== 'completed') return undefined
    let active = true
    let objectUrl = ''
    setLoadFailed(false)
    apiFetch(`/agents/assets/${asset.id}/content`, {
      headers: { Accept: 'image/*' },
    })
      .then((response) => response.blob())
      .then((blob) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setImageUrl(objectUrl)
      })
      .catch(() => {
        if (active) setLoadFailed(true)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [asset.id, asset.status])

  if (asset.status === 'generating') {
    return (
      <div className="generated-image-card is-loading" role="status">
        <div className="generated-image-placeholder" aria-hidden="true">
          <div className="generated-image-wait-mark">
            <SpinnerGap />
          </div>
          <span>正在构图</span>
        </div>
        <div className="generated-image-status">
          <ImageSquare weight="duotone" />
          <span><strong>正在生成图片</strong><small>图像模型正在绘制画面并生成细节</small></span>
        </div>
      </div>
    )
  }

  if (asset.status === 'failed' || asset.status === 'cancelled' || loadFailed) {
    return (
      <div className="generated-image-card is-error" role="status">
        <WarningCircle weight="duotone" />
        <span>
          <strong>{asset.status === 'cancelled' ? '图片生成已停止' : '图片暂时不可用'}</strong>
          <small>{asset.error_message || '请稍后重新生成'}</small>
        </span>
      </div>
    )
  }

  return (
    <div className="generated-image-card is-complete">
      {!imageUrl ? (
        <div className="generated-image-placeholder loading" role="status">
          <SpinnerGap className="generated-image-spinner" />
          <span>正在载入图片</span>
        </div>
      ) : (
        <Dialog.Root>
          <Dialog.Trigger>
            <button type="button" className="generated-image-preview" aria-label="查看生成图片大图">
              <img src={imageUrl} alt={`AI 生成图片：${asset.prompt}`} />
              <span><ArrowsOut /> 查看大图</span>
            </button>
          </Dialog.Trigger>
          <Dialog.Content className="generated-image-dialog">
            <div className="generated-image-dialog-toolbar">
              <Dialog.Title>生成图片</Dialog.Title>
              <div>
                <a href={imageUrl} download={`generated-${asset.id}.png`} title="下载图片">
                  <DownloadSimple />
                  <span>下载</span>
                </a>
                <Dialog.Close>
                  <IconButton variant="soft" color="gray" aria-label="关闭图片预览">
                    <X />
                  </IconButton>
                </Dialog.Close>
              </div>
            </div>
            <img className="generated-image-full" src={imageUrl} alt={`AI 生成图片：${asset.prompt}`} />
            <Dialog.Description className="generated-image-prompt">
              {asset.prompt}
            </Dialog.Description>
          </Dialog.Content>
        </Dialog.Root>
      )}
      <div className="generated-image-meta">
        <span>AI 生成</span>
        {asset.width && asset.height && <span>{asset.width} × {asset.height}</span>}
        {asset.file_size && <span>{formatBytes(asset.file_size)}</span>}
      </div>
    </div>
  )
}

import {
  CheckCircle,
  ImageSquare,
  ImagesSquare,
  UploadSimple,
  X,
} from '@phosphor-icons/react'
import { Button } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import { activityApi } from '../../lib/activityApi'
import { ApiError } from '../../lib/api'

export function ActivityCoverPicker({
  active,
  value,
  fallbackUrl,
  onChange,
}: {
  active: boolean
  value: string | null
  fallbackUrl: string | null
  onChange: (assetId: string | null) => void
}) {
  const queryClient = useQueryClient()
  const reduceMotion = useReducedMotion()
  const inputRef = useRef<HTMLInputElement>(null)
  const [libraryOpen, setLibraryOpen] = useState(false)

  const assets = useQuery({
    queryKey: ['activity-cover-assets'],
    queryFn: () => activityApi.coverAssets(true),
    enabled: active,
  })
  const upload = useMutation({
    mutationFn: (file: File) => activityApi.uploadCover(file),
    onSuccess: async (asset) => {
      onChange(asset.id)
      setLibraryOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['activity-cover-assets'] })
    },
  })

  const selected = assets.data?.items.find((asset) => asset.id === value) ?? null
  const selectedUrl = selected?.url ?? fallbackUrl
  const error = assets.isError
    ? assets.error instanceof ApiError ? assets.error.message : '封面素材加载失败。'
    : upload.isError
      ? upload.error instanceof ApiError ? upload.error.message : '封面没有上传成功。'
      : ''

  function chooseFile(file: File | undefined) {
    if (file) upload.mutate(file)
  }

  return (
    <section className="activity-cover-picker">
      <header className="activity-cover-picker-heading">
        <div>
          <span><ImagesSquare weight="duotone" /></span>
          <div>
            <strong>活动封面</strong>
            <small>从素材库选择，封面会同步用于活动卡片和广场背景。</small>
          </div>
        </div>
        <button
          type="button"
          className="activity-cover-library-trigger"
          aria-expanded={libraryOpen}
          onClick={() => setLibraryOpen((current) => !current)}
        >
          {libraryOpen ? '收起素材库' : value ? '更换封面' : '选择封面'}
        </button>
      </header>

      <div className={`activity-cover-current${selectedUrl ? ' has-cover' : ''}`}>
        <div
          className="activity-cover-current-visual"
          style={selectedUrl ? { backgroundImage: `url(${selectedUrl})` } : undefined}
        >
          {!selectedUrl && <ImageSquare weight="duotone" />}
          {selectedUrl && <span>当前封面</span>}
        </div>
        <div className="activity-cover-current-copy">
          <strong>{selected?.name ?? (selectedUrl ? '已有封面' : '使用默认视觉')}</strong>
          <small>
            {selectedUrl
              ? '保存草稿后，活动会通过素材 ID 引用这张 OSS 图片。'
              : '不选择也可以，页面会继续使用当前的紫蓝渐变背景。'}
          </small>
        </div>
        {value && (
          <button type="button" className="activity-cover-clear" onClick={() => onChange(null)}>
            <X />移除
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {libraryOpen && (
          <motion.div
            className="activity-cover-library"
            initial={reduceMotion ? false : { opacity: 0, height: 0, y: -6 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, height: 0, y: -6 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="activity-cover-library-toolbar">
              <div>
                <strong>封面素材库</strong>
                <small>{assets.data?.total ?? 0} 张素材 · JPG、PNG、WEBP</small>
              </div>
              <Button
                type="button"
                size="1"
                variant="soft"
                loading={upload.isPending}
                onClick={() => inputRef.current?.click()}
              >
                <UploadSimple />上传新封面
              </Button>
              <input
                ref={inputRef}
                hidden
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  chooseFile(event.target.files?.[0])
                  event.target.value = ''
                }}
              />
            </div>

            {error && <p className="activity-cover-library-error">{error}</p>}
            {assets.isLoading ? (
              <div className="activity-cover-library-loading" aria-label="正在加载封面素材">
                {Array.from({ length: 6 }, (_, index) => <i key={index} />)}
              </div>
            ) : assets.data?.items.length ? (
              <div className="activity-cover-grid">
                {assets.data.items.map((asset) => {
                  const checked = asset.id === value
                  return (
                    <motion.button
                      type="button"
                      key={asset.id}
                      className={`${checked ? 'selected ' : ''}${asset.is_enabled ? '' : 'disabled'}`.trim()}
                      disabled={!asset.is_enabled}
                      whileHover={reduceMotion || !asset.is_enabled ? undefined : { y: -3 }}
                      whileTap={reduceMotion || !asset.is_enabled ? undefined : { scale: 0.985 }}
                      onClick={() => {
                        onChange(asset.id)
                        setLibraryOpen(false)
                      }}
                    >
                      <span style={{ backgroundImage: `url(${asset.url})` }} />
                      <b>{asset.name}</b>
                      <small>{asset.is_enabled ? '可用于活动' : '已停用'}</small>
                      {checked && (
                        <motion.i
                          initial={reduceMotion ? false : { scale: 0, rotate: -20 }}
                          animate={{ scale: 1, rotate: 0 }}
                        >
                          <CheckCircle weight="fill" />
                        </motion.i>
                      )}
                    </motion.button>
                  )
                })}
              </div>
            ) : (
              <button
                type="button"
                className="activity-cover-library-empty"
                onClick={() => inputRef.current?.click()}
              >
                <span><UploadSimple weight="duotone" /></span>
                <strong>上传第一张活动封面</strong>
                <small>图片会保存到 OSS，以后创建活动时可以重复选择。</small>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

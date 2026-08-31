import {
  ArrowCounterClockwise,
  EyeSlash,
  LinkSimple,
  X,
} from '@phosphor-icons/react'
import { Avatar, Dialog } from '@radix-ui/themes'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '../../contexts/ToastContext'
import { ApiError } from '../../lib/api'
import { formatSocialTime, socialAuthorName } from '../../lib/socialFormat'
import { socialApi } from '../../lib/socialApi'
import type { SocialPost } from '../../types/api'

export function SocialModerationDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const hiddenPosts = useQuery({
    queryKey: ['social', 'hidden-posts'],
    queryFn: socialApi.hiddenPosts,
    enabled: open,
  })
  const restorePost = useMutation({
    mutationFn: (post: SocialPost) => socialApi.setPostHidden(post.id, false),
    onSuccess: async () => {
      showToast({ title: '动态已恢复到公开内容流' })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
        queryClient.invalidateQueries({ queryKey: ['social', 'hot'] }),
        queryClient.invalidateQueries({ queryKey: ['social', 'hidden-posts'] }),
      ])
    },
    onError: (error) => showToast({
      title: '恢复失败',
      description: error instanceof ApiError ? error.message : '请稍后重试。',
    }),
  })

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Content className="social-moderation-dialog" maxWidth="720px">
        <header className="social-moderation-header">
          <span><EyeSlash weight="duotone" /></span>
          <div>
            <Dialog.Title>隐藏内容</Dialog.Title>
            <Dialog.Description>这里保留管理员隐藏的动态，需要时可以恢复公开。</Dialog.Description>
          </div>
          <Dialog.Close>
            <button type="button" aria-label="关闭"><X /></button>
          </Dialog.Close>
        </header>

        <div className="social-hidden-list">
          {hiddenPosts.isLoading ? (
            <div className="social-hidden-loading"><i /><i /><i /></div>
          ) : hiddenPosts.isError ? (
            <div className="social-hidden-empty">
              <EyeSlash />
              <strong>暂时无法读取隐藏内容</strong>
              <span>{hiddenPosts.error instanceof ApiError ? hiddenPosts.error.message : '请稍后重试。'}</span>
            </div>
          ) : hiddenPosts.data?.length ? hiddenPosts.data.map((post) => {
            const name = socialAuthorName(post.author)
            return (
              <article key={post.id}>
                <Avatar
                  radius="full"
                  size="2"
                  src={post.author.avatar_url || undefined}
                  fallback={name.slice(0, 2)}
                />
                <div>
                  <header><strong>{name}</strong><time>{formatSocialTime(post.created_at)}</time></header>
                  <p>{post.content || (post.images.length ? `${post.images.length} 张图片` : '链接动态')}</p>
                  {post.link_url && <small><LinkSimple />{post.link_url}</small>}
                  {post.hidden_reason && <span>隐藏原因：{post.hidden_reason}</span>}
                </div>
                <button
                  type="button"
                  disabled={restorePost.isPending}
                  onClick={() => restorePost.mutate(post)}
                >
                  <ArrowCounterClockwise />恢复公开
                </button>
              </article>
            )
          }) : (
            <div className="social-hidden-empty">
              <EyeSlash weight="duotone" />
              <strong>没有隐藏动态</strong>
              <span>内容流目前无需额外处理。</span>
            </div>
          )}
        </div>
      </Dialog.Content>
    </Dialog.Root>
  )
}

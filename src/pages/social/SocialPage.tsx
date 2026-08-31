import {
  ArrowDown,
  Broadcast,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react'
import { type InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ConfirmActionDialog } from '../../components/common/ConfirmActionDialog'
import { EmptyState, ListSkeleton } from '../../components/common/States'
import { SocialComposer } from '../../components/social/SocialComposer'
import { SocialHotPosts } from '../../components/social/SocialHotPosts'
import { SocialModerationDialog } from '../../components/social/SocialModerationDialog'
import { SocialPostCard } from '../../components/social/SocialPostCard'
import { SocialSignalHero } from '../../components/social/SocialSignalHero'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { ApiError } from '../../lib/api'
import { socialApi } from '../../lib/socialApi'
import type { SocialFeed, SocialPost } from '../../types/api'

type PostAction = {
  kind: 'delete' | 'hide'
  post: SocialPost
}

function replaceFeedPost(
  data: InfiniteData<SocialFeed, unknown> | undefined,
  postId: string,
  update: (post: SocialPost) => SocialPost,
) {
  if (!data) return data
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((post) => post.id === postId ? update(post) : post),
    })),
  }
}

export function SocialPage() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [composerOpen, setComposerOpen] = useState(false)
  const [pendingLikeId, setPendingLikeId] = useState<string | null>(null)
  const [postAction, setPostAction] = useState<PostAction | null>(null)
  const [hideReason, setHideReason] = useState('')
  const [moderationOpen, setModerationOpen] = useState(false)
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin'

  const feed = useInfiniteQuery({
    queryKey: ['social', 'feed'],
    queryFn: ({ pageParam }) => socialApi.feed(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
  })

  const hotPosts = useQuery({
    queryKey: ['social', 'hot'],
    queryFn: () => socialApi.hotPosts(),
    staleTime: 30_000,
  })

  const publishPost = useMutation({
    mutationFn: async (payload: {
      content: string | null
      linkUrl: string | null
      files: File[]
    }) => {
      const media = await Promise.all(payload.files.map(socialApi.uploadImage))
      return socialApi.createPost({
        content: payload.content,
        link_url: payload.linkUrl,
        media_ids: media.map((item) => item.id),
      })
    },
    onSuccess: async () => {
      showToast({ title: '动态已发布', description: '现在所有用户都能在内容流中看到它。' })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
        queryClient.invalidateQueries({ queryKey: ['social', 'hot'] }),
      ])
    },
    onError: (error) => showToast({
      title: '动态没有发布成功',
      description: error instanceof ApiError ? error.message : '请稍后重试。',
    }),
  })

  const toggleLike = useMutation({
    mutationFn: (post: SocialPost) => post.viewer_has_liked
      ? socialApi.unlikePost(post.id)
      : socialApi.likePost(post.id),
    onMutate: (post) => setPendingLikeId(post.id),
    onSuccess: async (result, post) => {
      queryClient.setQueryData<InfiniteData<SocialFeed, unknown>>(
        ['social', 'feed'],
        (current) => replaceFeedPost(current, post.id, (item) => ({
          ...item,
          viewer_has_liked: result.liked,
          like_count: result.like_count,
        })),
      )
      await queryClient.invalidateQueries({ queryKey: ['social', 'hot'] })
    },
    onError: (error) => showToast({
      title: '点赞状态没有更新',
      description: error instanceof ApiError ? error.message : '请稍后重试。',
    }),
    onSettled: () => setPendingLikeId(null),
  })

  const runPostAction = useMutation({
    mutationFn: async (action: PostAction) => {
      if (action.kind === 'delete') return socialApi.deletePost(action.post.id)
      return socialApi.setPostHidden(action.post.id, true, hideReason.trim() || '管理员隐藏')
    },
    onSuccess: async (_, action) => {
      setPostAction(null)
      setHideReason('')
      showToast({ title: action.kind === 'delete' ? '动态已删除' : '动态已隐藏' })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
        queryClient.invalidateQueries({ queryKey: ['social', 'hot'] }),
        queryClient.invalidateQueries({ queryKey: ['social', 'hidden-posts'] }),
      ])
    },
    onError: (error) => showToast({
      title: '操作没有完成',
      description: error instanceof ApiError ? error.message : '请稍后重试。',
    }),
  })

  const posts = feed.data?.pages.flatMap((page) => page.items) ?? []

  function refreshFeedCounts() {
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['social', 'feed'] }),
      queryClient.invalidateQueries({ queryKey: ['social', 'hot'] }),
    ])
  }

  return (
    <div className="page-container social-page">
      <SocialSignalHero
        posts={posts}
        hotPosts={hotPosts.data ?? []}
        loading={feed.isLoading || hotPosts.isLoading}
        isAdmin={isAdmin}
        onCreate={() => setComposerOpen(true)}
        onModerate={() => setModerationOpen(true)}
      />

      <SocialComposer
        open={composerOpen}
        user={user}
        onOpenChange={setComposerOpen}
        onPublish={(payload) => publishPost.mutateAsync(payload)}
      />

      <div className="social-layout">
        <main className="social-main-column">
          <section className="social-feed" aria-label="公开动态流">
            <header className="social-feed-heading">
              <div><Broadcast weight="duotone" /><span><strong>最新分享</strong><small>按发布时间排列</small></span></div>
            </header>

            {feed.isLoading ? (
              <div className="social-feed-loading"><ListSkeleton rows={5} /></div>
            ) : feed.isError ? (
              <div className="social-feed-error">
                <WarningCircle weight="duotone" />
                <div>
                  <strong>动态暂时无法加载</strong>
                  <span>{feed.error instanceof ApiError ? feed.error.message : '请稍后重新加载。'}</span>
                </div>
                <button type="button" onClick={() => void feed.refetch()}>重新加载</button>
              </div>
            ) : posts.length === 0 ? (
              <div className="social-feed-empty">
                <EmptyState
                  icon={<Sparkle weight="duotone" />}
                  title="这里还很安静"
                  description="发布第一条动态，让动态广场开始运转。"
                  action={{ label: '发布动态', onClick: () => setComposerOpen(true) }}
                />
              </div>
            ) : (
              <div className="social-post-list">
                {posts.map((post) => (
                  <SocialPostCard
                    key={post.id}
                    post={post}
                    isAdmin={isAdmin}
                    likePending={pendingLikeId === post.id}
                    onToggleLike={(target) => toggleLike.mutate(target)}
                    onDelete={(target) => setPostAction({ kind: 'delete', post: target })}
                    onHide={(target) => setPostAction({ kind: 'hide', post: target })}
                    onCommentsChanged={refreshFeedCounts}
                  />
                ))}
              </div>
            )}

            {feed.hasNextPage && (
              <button
                type="button"
                className="social-load-more"
                disabled={feed.isFetchingNextPage}
                onClick={() => void feed.fetchNextPage()}
              >
                <ArrowDown />{feed.isFetchingNextPage ? '正在读取' : '继续浏览'}
              </button>
            )}
          </section>
        </main>

        <aside className="social-hot-rail">
          <SocialHotPosts
            posts={hotPosts.data ?? []}
            isLoading={hotPosts.isLoading}
            isError={hotPosts.isError}
            onRetry={() => void hotPosts.refetch()}
          />
        </aside>
      </div>

      <ConfirmActionDialog
        open={postAction !== null}
        title={postAction?.kind === 'hide' ? '确认隐藏这条动态？' : '确认删除这条动态？'}
        description={postAction?.kind === 'hide'
          ? '隐藏后会从公开内容流移除，管理员仍可在隐藏内容中恢复。'
          : '删除后不会再向任何用户展示。'}
        confirmLabel={postAction?.kind === 'hide' ? '确认隐藏' : '确认删除'}
        destructive
        loading={runPostAction.isPending}
        onOpenChange={(open) => {
          if (!open) {
            setPostAction(null)
            setHideReason('')
          }
        }}
        onConfirm={() => { if (postAction) runPostAction.mutate(postAction) }}
      >
        {postAction?.kind === 'hide' && (
          <label className="social-hide-reason">
            <span>隐藏原因 <small>可选</small></span>
            <input
              value={hideReason}
              maxLength={500}
              placeholder="例如：内容需要调整"
              disabled={runPostAction.isPending}
              onChange={(event) => setHideReason(event.target.value)}
            />
          </label>
        )}
      </ConfirmActionDialog>

      {isAdmin && (
        <SocialModerationDialog open={moderationOpen} onOpenChange={setModerationOpen} />
      )}
    </div>
  )
}

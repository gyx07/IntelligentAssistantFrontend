import {
  ArrowBendUpLeft,
  ArrowCounterClockwise,
  ChatCircleDots,
  EyeSlash,
  PaperPlaneTilt,
  Trash,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import { Avatar } from '@radix-ui/themes'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { ConfirmActionDialog } from '../common/ConfirmActionDialog'
import { useToast } from '../../contexts/ToastContext'
import { ApiError } from '../../lib/api'
import { formatSocialTime, socialAuthorName } from '../../lib/socialFormat'
import { socialApi } from '../../lib/socialApi'
import type { SocialComment } from '../../types/api'

interface SocialCommentsProps {
  postId: string
  isAdmin: boolean
  onCommentsChanged: () => void
}

type CommentAction = {
  kind: 'delete' | 'hide' | 'restore'
  comment: SocialComment
}

function CommentItem({
  comment,
  nested,
  isAdmin,
  onReply,
  onAction,
}: {
  comment: SocialComment
  nested?: boolean
  isAdmin: boolean
  onReply: (comment: SocialComment) => void
  onAction: (action: CommentAction) => void
}) {
  const authorName = socialAuthorName(comment.author)
  const isPublished = comment.status === 'published'
  return (
    <article className={`social-comment${nested ? ' nested' : ''}`}>
      <Avatar
        radius="full"
        size={nested ? '1' : '2'}
        src={comment.author.avatar_url || undefined}
        fallback={authorName.slice(0, 2)}
      />
      <div className="social-comment-body">
        <header>
          <strong>{authorName}</strong>
          {comment.reply_to_user && (
            <span>回复 {socialAuthorName(comment.reply_to_user)}</span>
          )}
          <time dateTime={comment.created_at}>{formatSocialTime(comment.created_at)}</time>
        </header>
        {isPublished ? (
          <p>{comment.content}</p>
        ) : (
          <p className="social-comment-placeholder">
            {comment.status === 'hidden' ? '该评论已被管理员隐藏' : '该评论已被作者删除'}
          </p>
        )}
        <footer>
          {isPublished && (
            <button type="button" onClick={() => onReply(comment)}>
              <ArrowBendUpLeft />回复
            </button>
          )}
          {comment.can_delete && comment.status !== 'deleted' && (
            <button type="button" onClick={() => onAction({ kind: 'delete', comment })}>
              <Trash />删除
            </button>
          )}
          {isAdmin && isPublished && (
            <button type="button" onClick={() => onAction({ kind: 'hide', comment })}>
              <EyeSlash />隐藏
            </button>
          )}
          {isAdmin && comment.status === 'hidden' && (
            <button type="button" onClick={() => onAction({ kind: 'restore', comment })}>
              <ArrowCounterClockwise />恢复
            </button>
          )}
        </footer>
      </div>
    </article>
  )
}

export function SocialComments({ postId, isAdmin, onCommentsChanged }: SocialCommentsProps) {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [content, setContent] = useState('')
  const [replyTarget, setReplyTarget] = useState<SocialComment | null>(null)
  const [action, setAction] = useState<CommentAction | null>(null)

  const commentsQuery = useInfiniteQuery({
    queryKey: ['social', 'comments', postId],
    queryFn: ({ pageParam }) => socialApi.comments(postId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
  })

  const createComment = useMutation({
    mutationFn: () => socialApi.createComment(postId, {
      content: content.trim(),
      reply_to_comment_id: replyTarget?.id ?? null,
    }),
    onSuccess: async () => {
      setContent('')
      setReplyTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['social', 'comments', postId] })
      onCommentsChanged()
    },
    onError: (error) => showToast({
      title: '评论没有发出去',
      description: error instanceof ApiError ? error.message : '请稍后重试。',
    }),
  })

  const commentAction = useMutation({
    mutationFn: async (target: CommentAction) => {
      if (target.kind === 'delete') return socialApi.deleteComment(target.comment.id)
      return socialApi.setCommentHidden(
        target.comment.id,
        target.kind === 'hide',
        target.kind === 'hide' ? '管理员隐藏' : undefined,
      )
    },
    onSuccess: async (_, target) => {
      setAction(null)
      showToast({
        title: target.kind === 'delete'
          ? '评论已删除'
          : target.kind === 'hide' ? '评论已隐藏' : '评论已恢复',
      })
      await queryClient.invalidateQueries({ queryKey: ['social', 'comments', postId] })
      onCommentsChanged()
    },
    onError: (error) => showToast({
      title: '操作没有完成',
      description: error instanceof ApiError ? error.message : '请稍后重试。',
    }),
  })

  const comments = commentsQuery.data?.pages.flatMap((page) => page.items) ?? []

  function beginReply(comment: SocialComment) {
    setReplyTarget(comment)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  return (
    <section className="social-comments" aria-label="评论区">
      {commentsQuery.isLoading ? (
        <div className="social-comments-loading"><i /><i /><i /></div>
      ) : commentsQuery.isError ? (
        <div className="social-comments-error">
          <WarningCircle />
          <span>{commentsQuery.error instanceof ApiError ? commentsQuery.error.message : '评论暂时无法加载'}</span>
          <button type="button" onClick={() => void commentsQuery.refetch()}>重试</button>
        </div>
      ) : comments.length === 0 ? (
        <div className="social-comments-empty">
          <ChatCircleDots weight="duotone" />
          <span>还没有评论，来开启讨论吧。</span>
        </div>
      ) : (
        <div className="social-comment-list">
          {comments.map((comment) => (
            <div className="social-comment-thread" key={comment.id}>
              <CommentItem
                comment={comment}
                isAdmin={isAdmin}
                onReply={beginReply}
                onAction={setAction}
              />
              {comment.replies.length > 0 && (
                <div className="social-comment-replies">
                  {comment.replies.map((reply) => (
                    <CommentItem
                      key={reply.id}
                      comment={reply}
                      nested
                      isAdmin={isAdmin}
                      onReply={beginReply}
                      onAction={setAction}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {commentsQuery.hasNextPage && (
        <button
          type="button"
          className="social-comments-more"
          disabled={commentsQuery.isFetchingNextPage}
          onClick={() => void commentsQuery.fetchNextPage()}
        >
          {commentsQuery.isFetchingNextPage ? '正在加载' : '查看更多评论'}
        </button>
      )}

      <div className="social-comment-composer">
        {replyTarget && (
          <div className="social-reply-target">
            <span>回复 {socialAuthorName(replyTarget.author)}</span>
            <button type="button" aria-label="取消回复" onClick={() => setReplyTarget(null)}><X /></button>
          </div>
        )}
        <div>
          <textarea
            ref={inputRef}
            rows={1}
            maxLength={500}
            value={content}
            placeholder={replyTarget ? '写下你的回复…' : '参与讨论…'}
            disabled={createComment.isPending}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && content.trim()) {
                event.preventDefault()
                createComment.mutate()
              }
            }}
          />
          <button
            type="button"
            aria-label="发送评论"
            disabled={!content.trim() || createComment.isPending}
            onClick={() => createComment.mutate()}
          >
            <PaperPlaneTilt weight="fill" />
          </button>
        </div>
      </div>

      <ConfirmActionDialog
        open={action !== null}
        title={action?.kind === 'hide'
          ? '确认隐藏这条评论？'
          : action?.kind === 'restore' ? '确认恢复这条评论？' : '确认删除这条评论？'}
        description={action?.kind === 'hide'
          ? '隐藏后其他用户只能看到管理占位提示。'
          : action?.kind === 'restore'
            ? '恢复后评论内容会重新向所有用户展示。'
            : '删除后评论内容不再展示，但回复关系仍会保留。'}
        confirmLabel={action?.kind === 'hide'
          ? '确认隐藏'
          : action?.kind === 'restore' ? '确认恢复' : '确认删除'}
        destructive={action?.kind !== 'restore'}
        loading={commentAction.isPending}
        onOpenChange={(open) => { if (!open) setAction(null) }}
        onConfirm={() => { if (action) commentAction.mutate(action) }}
      />
    </section>
  )
}

import {
  ArrowSquareOut,
  ChatCircle,
  Clock,
  EyeSlash,
  ImageSquare,
  Trash,
} from '@phosphor-icons/react'
import { Avatar, Dialog } from '@radix-ui/themes'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { formatSocialExactTime, formatSocialPublishedAt, socialAuthorName } from '../../lib/socialFormat'
import type { SocialPost } from '../../types/api'
import { SocialComments } from './SocialComments'
import { SocialLikeButton } from './SocialLikeButton'
import { SocialPostContent } from './SocialPostContent'

interface SocialPostCardProps {
  post: SocialPost
  isAdmin: boolean
  likePending: boolean
  onToggleLike: (post: SocialPost) => void
  onDelete: (post: SocialPost) => void
  onHide: (post: SocialPost) => void
  onCommentsChanged: () => void
}

function linkHost(value: string) {
  try {
    return new URL(value).hostname
  } catch {
    return value
  }
}

export function SocialPostCard({
  post,
  isAdmin,
  likePending,
  onToggleLike,
  onDelete,
  onHide,
  onCommentsChanged,
}: SocialPostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const reduceMotion = useReducedMotion()
  const authorName = socialAuthorName(post.author)

  return (
    <motion.article
      className="social-post-card"
      id={`social-post-${post.id}`}
      layout="position"
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <i className="social-stream-node" aria-hidden="true" />
      <header className="social-post-header">
        <Avatar
          radius="full"
          size="3"
          src={post.author.avatar_url || undefined}
          fallback={authorName.slice(0, 2)}
        />
        <div className="social-post-author">
          <div>
            <strong>{authorName}</strong>
            <span>@{post.author.display_name}</span>
          </div>
          <time dateTime={post.created_at} title={formatSocialExactTime(post.created_at)}>
            <Clock aria-hidden="true" />
            发布于 {formatSocialPublishedAt(post.created_at)}
          </time>
        </div>
      </header>

      {post.content && <SocialPostContent content={post.content} />}

      {post.images.length > 0 && (
        <div className={`social-post-images count-${Math.min(post.images.length, 4)}`}>
          {post.images.map((image, index) => (
            <button
              type="button"
              key={image.id}
              aria-label={`查看第 ${index + 1} 张图片`}
              onClick={() => setSelectedImage(image.url)}
            >
              <img loading="lazy" src={image.url} alt={`动态图片 ${index + 1}`} />
              <span><ImageSquare />查看</span>
            </button>
          ))}
        </div>
      )}

      {post.link_url && (
        <a
          className="social-link-card"
          href={post.link_url}
          target="_blank"
          rel="noreferrer"
        >
          <span><ArrowSquareOut weight="duotone" /></span>
          <div>
            <strong>{linkHost(post.link_url)}</strong>
            <small>{post.link_url}</small>
          </div>
          <ArrowSquareOut />
        </a>
      )}

      <footer className="social-post-actions">
        <SocialLikeButton
          liked={post.viewer_has_liked}
          count={post.like_count}
          pending={likePending}
          onClick={() => onToggleLike(post)}
        />
        <button
          type="button"
          className={commentsOpen ? 'active' : ''}
          aria-expanded={commentsOpen}
          onClick={() => setCommentsOpen((value) => !value)}
        >
          <ChatCircle weight={commentsOpen ? 'fill' : 'regular'} />
          <span>{post.comment_count > 0 ? post.comment_count : '评论'}</span>
        </button>
        <div className="social-post-management">
          {isAdmin && (
            <button type="button" onClick={() => onHide(post)}>
              <EyeSlash />隐藏
            </button>
          )}
          {post.can_delete && (
            <button type="button" onClick={() => onDelete(post)}>
              <Trash />删除
            </button>
          )}
        </div>
      </footer>

      {commentsOpen && (
        <SocialComments
          postId={post.id}
          isAdmin={isAdmin}
          onCommentsChanged={onCommentsChanged}
        />
      )}

      <Dialog.Root open={selectedImage !== null} onOpenChange={(open) => { if (!open) setSelectedImage(null) }}>
        <Dialog.Content className="social-image-dialog" maxWidth="1040px">
          <Dialog.Title className="sr-only">查看动态图片</Dialog.Title>
          <Dialog.Description className="sr-only">按原始比例查看动态中的图片。</Dialog.Description>
          {selectedImage && <img src={selectedImage} alt="动态图片大图" />}
        </Dialog.Content>
      </Dialog.Root>
    </motion.article>
  )
}

import {
  ChatCircle,
  Clock,
  Crown,
  Heart,
  Medal,
  TrendUp,
  WarningCircle,
} from '@phosphor-icons/react'
import { Skeleton } from '@radix-ui/themes'
import { formatSocialExactTime, formatSocialPublishedAt, socialAuthorName } from '../../lib/socialFormat'
import type { SocialPost } from '../../types/api'

function postSummary(post: SocialPost) {
  const content = post.content?.trim()
  if (content) return content.length > 64 ? `${content.slice(0, 64)}…` : content
  if (post.images.length) return `分享了 ${post.images.length} 张图片`
  return '分享了一个链接'
}

function HotRankBadge({ rank }: { rank: number }) {
  const label = String(rank).padStart(2, '0')
  const Icon = rank === 1 ? Crown : rank <= 3 ? Medal : null

  return (
    <span
      className={`social-hot-rank rank-${rank}${Icon ? ' is-podium' : ''}`}
      aria-label={`第 ${rank} 名`}
    >
      {Icon && <Icon weight={rank === 1 ? 'fill' : 'duotone'} aria-hidden="true" />}
      <b>{label}</b>
    </span>
  )
}

export function SocialHotPosts({
  posts,
  isLoading,
  isError,
  onRetry,
}: {
  posts: SocialPost[]
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}) {
  return (
    <section className="social-hot-card" aria-labelledby="social-hot-title">
      <header className="social-hot-header">
        <span><TrendUp weight="duotone" /></span>
        <div>
          <h2 id="social-hot-title">热点动态</h2>
          <p>按点赞和评论互动量排序</p>
        </div>
      </header>

      {isLoading ? (
        <div className="social-hot-loading" aria-label="热点动态加载中">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index}>
              <Skeleton width="28px" height="28px" />
              <span>
                <Skeleton width={`${74 - index * 7}%`} height="12px" />
                <Skeleton width="92%" height="10px" />
              </span>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="social-hot-message error">
          <WarningCircle weight="duotone" />
          <strong>热点暂时无法加载</strong>
          <button type="button" onClick={onRetry}>重新加载</button>
        </div>
      ) : posts.length ? (
        <ol className="social-hot-list">
          {posts.map((post, index) => (
            <li key={post.id}>
              <a href={`#social-post-${post.id}`}>
                <HotRankBadge rank={index + 1} />
                <div>
                  <div className="social-hot-author-line">
                    <strong>{socialAuthorName(post.author)}</strong>
                    <time dateTime={post.created_at} title={formatSocialExactTime(post.created_at)}>
                      <Clock aria-hidden="true" />
                      {formatSocialPublishedAt(post.created_at)}
                    </time>
                  </div>
                  <p>{postSummary(post)}</p>
                  <small>
                    <span><Heart weight="fill" />{post.like_count}</span>
                    <span><ChatCircle weight="fill" />{post.comment_count}</span>
                  </small>
                </div>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <div className="social-hot-message">
          <TrendUp weight="duotone" />
          <strong>还没有形成热点</strong>
          <p>产生点赞或评论后，动态会出现在这里。</p>
        </div>
      )}
    </section>
  )
}

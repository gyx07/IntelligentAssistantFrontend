import {
  Broadcast,
  EyeSlash,
  Plus,
} from '@phosphor-icons/react'
import { Avatar } from '@radix-ui/themes'
import { motion, useReducedMotion } from 'motion/react'
import { NumberTicker } from '../magicui/number-ticker'
import { socialAuthorName } from '../../lib/socialFormat'
import type { SocialAuthor, SocialPost } from '../../types/api'
import './SocialSignalHero.css'

function uniqueAuthors(posts: SocialPost[]) {
  const authors = new Map<string, SocialAuthor>()
  for (const post of posts) authors.set(post.author.id, post.author)
  return [...authors.values()].slice(0, 4)
}

export function SocialSignalHero({
  posts,
  hotPosts,
  loading,
  isAdmin,
  onCreate,
  onModerate,
}: {
  posts: SocialPost[]
  hotPosts: SocialPost[]
  loading: boolean
  isAdmin: boolean
  onCreate: () => void
  onModerate: () => void
}) {
  const reduceMotion = useReducedMotion()
  const authors = uniqueAuthors([...hotPosts, ...posts])
  const interactionCount = posts.reduce(
    (total, post) => total + post.like_count + post.comment_count,
    0,
  )

  return (
    <motion.section
      className="social-signal-hero"
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduceMotion ? 0.01 : 0.5, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="social-page-title"
    >
      <motion.span
        className="social-signal-ambient"
        aria-hidden="true"
        animate={reduceMotion ? undefined : { x: ['-8%', '9%', '-8%'], opacity: [0.45, 0.72, 0.45] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="social-signal-copy">
        <span className="social-signal-kicker"><Broadcast weight="duotone" />全员公开内容流</span>
        <h1 id="social-page-title">动态广场</h1>
        <p>浏览大家分享的进展、想法和有价值的链接，让每一次交流都沉淀为可见的社区脉搏。</p>
        <div className="social-page-actions">
          {isAdmin && (
            <button type="button" className="social-moderation-trigger" onClick={onModerate}>
              <EyeSlash weight="duotone" />管理隐藏内容
            </button>
          )}
          <button type="button" className="social-create-trigger" onClick={onCreate}>
            <Plus weight="bold" />发布动态
          </button>
        </div>
      </div>

      <motion.div
        className="social-pulse-panel"
        initial={reduceMotion ? false : { opacity: 0, x: 16, scale: 0.97 }}
        animate={{ opacity: 1, x: 0, scale: 1 }}
        transition={{ duration: reduceMotion ? 0.01 : 0.55, delay: reduceMotion ? 0 : 0.08, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="social-pulse-visual" aria-hidden="true">
          <motion.span
            className="social-pulse-ring ring-one"
            animate={reduceMotion ? undefined : { scale: [0.82, 1.18], opacity: [0.7, 0] }}
            transition={{ duration: 2.7, repeat: Infinity, ease: 'easeOut' }}
          />
          <motion.span
            className="social-pulse-ring ring-two"
            animate={reduceMotion ? undefined : { scale: [0.78, 1.12], opacity: [0.55, 0] }}
            transition={{ duration: 2.7, delay: 1.05, repeat: Infinity, ease: 'easeOut' }}
          />
          <span className="social-pulse-core"><Broadcast weight="duotone" /></span>
          {authors.map((author, index) => (
            <span className={`social-pulse-avatar position-${index + 1}`} key={author.id}>
              <Avatar
                radius="full"
                size="2"
                src={author.avatar_url || undefined}
                fallback={socialAuthorName(author).slice(0, 2)}
              />
            </span>
          ))}
        </div>

        <div className="social-pulse-summary">
          <span>社区脉搏</span>
          <strong>{loading ? '正在汇总当前内容' : authors.length ? `${authors.length} 位创作者进入当前视野` : '等待第一位创作者发声'}</strong>
          <dl aria-label="当前动态互动快照">
            <div>
              <dt>已加载动态</dt>
              <dd>{loading ? '…' : <NumberTicker value={posts.length} />}</dd>
            </div>
            <div>
              <dt>当前互动</dt>
              <dd>{loading ? '…' : <NumberTicker value={interactionCount} />}</dd>
            </div>
            <div>
              <dt>热点动态</dt>
              <dd>{loading ? '…' : <NumberTicker value={hotPosts.length} />}</dd>
            </div>
          </dl>
        </div>
      </motion.div>
    </motion.section>
  )
}

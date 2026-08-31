import type { ReactNode } from 'react'
import { Quotes, ShieldCheck, Sparkle } from '@phosphor-icons/react'
import { Brand } from '../../components/common/Brand'
import { BlurFade } from '../../components/magicui/blur-fade'

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string
  description: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="产品介绍">
        <Brand />
        <BlurFade className="auth-story-center" delay={0.06} yOffset={12}>
          <div className="auth-thesis">
            <span className="auth-kicker">Knowledge, ordered.</span>
            <h1>知识有出处，<br />回答有依据。</h1>
            <p>把散落的文档整理成可以追问、可以核验的企业知识空间。</p>
          </div>
          <div className="auth-proof-grid" aria-label="产品能力">
            <div><Quotes weight="duotone" /><span><strong>引用可核验</strong><small>回答连接到原始资料</small></span></div>
            <div><ShieldCheck weight="duotone" /><span><strong>权限可控制</strong><small>敏感操作经过确认</small></span></div>
            <div><Sparkle weight="duotone" /><span><strong>任务可协作</strong><small>问答与项目资料联动</small></span></div>
          </div>
        </BlurFade>
        <div className="source-rhythm" aria-hidden="true">
          <span>DOC</span><i /><span>VECTOR</span><i /><span>ANSWER</span>
        </div>
      </section>
      <section className="auth-panel">
        <BlurFade className="auth-form-wrap" delay={0.12} yOffset={10}>
          <div className="auth-mobile-brand"><Brand /></div>
          <header>
            <h2>{title}</h2>
            <p>{description}</p>
          </header>
          {children}
          <footer>{footer}</footer>
        </BlurFade>
      </section>
    </main>
  )
}

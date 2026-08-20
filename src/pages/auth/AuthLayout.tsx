import type { ReactNode } from 'react'
import { Brand } from '../../components/common/Brand'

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
        <div className="auth-thesis">
          <span className="auth-kicker">Knowledge, ordered.</span>
          <h1>知识有出处，<br />回答有依据。</h1>
          <p>把散落的文档整理成可以追问、可以核验的个人知识空间。</p>
        </div>
        <div className="source-rhythm" aria-hidden="true">
          <span>DOC</span><i /><span>VECTOR</span><i /><span>ANSWER</span>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><Brand /></div>
          <header>
            <h2>{title}</h2>
            <p>{description}</p>
          </header>
          {children}
          <footer>{footer}</footer>
        </div>
      </section>
    </main>
  )
}


import { ArrowLeft, Compass } from '@phosphor-icons/react'
import { Button } from '@radix-ui/themes'
import { Link } from 'react-router-dom'
import { Brand } from '../components/common/Brand'

export function NotFoundPage() {
  return (
    <main className="not-found-page">
      <Brand />
      <div className="not-found-icon"><Compass weight="duotone" /></div>
      <h1>这个页面不存在</h1>
      <p>地址可能已变更，返回知识问答继续使用。</p>
      <Button asChild><Link to="/chat"><ArrowLeft /> 返回工作台</Link></Button>
    </main>
  )
}

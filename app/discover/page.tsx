import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DiscoverPanel } from './discover-panel'

export default function DiscoverPage() {
  if (process.env.NODE_ENV !== 'development') notFound()

  return (
    <main className="shell detail">
      <Link className="back-link" href="/">
        返回精选热点
      </Link>
      <h1>近期值得关注</h1>
      <p className="topic-lede">从百度热搜里挑体育和科技话题，再找报道核对。</p>
      <DiscoverPanel />
      <p>
        <Link href="/discover/replay" prefetch={false}>
          顺丰到付新闻追踪演练
        </Link>
      </p>
    </main>
  )
}

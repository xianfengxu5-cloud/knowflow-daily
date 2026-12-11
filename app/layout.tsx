import Link from 'next/link'
import type { ReactNode } from 'react'
import './globals.css'
import { HeaderNav } from './header-nav'

export const metadata = {
  title: 'KnowFlow · AI 互动知识探索日刊',
  description:
    '每日早八更新昨日全网热点沉淀版，通过互动模拟、好奇心追问与知识挑战，从一条热搜读懂一个知识点。',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <div className="shell site-header-inner">
            <div className="site-brand">
              <Link className="wordmark" href="/">
                KnowFlow
              </Link>
              <span className="wordmark-sub">昨日热点日刊</span>
            </div>
            <HeaderNav />
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}

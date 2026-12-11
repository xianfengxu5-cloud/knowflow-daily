import Link from 'next/link'
import type { ReactNode } from 'react'
import './globals.css'
import { HeaderNav } from './header-nav'

export const metadata = {
  title: '轻知 KnowFlow · 好玩又严谨的早八日刊',
  description:
    '把全球前沿科技、宏观数据与科学冷知识，变成每天早八 2 分钟就能读懂、听懂、玩懂的趣味日刊。',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <div className="shell site-header-inner">
            <div className="site-brand">
              <Link className="wordmark" href="/">
                轻知 KnowFlow
              </Link>
              <span className="wordmark-sub">好玩又严谨的早八日刊</span>
            </div>
            <HeaderNav />
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}

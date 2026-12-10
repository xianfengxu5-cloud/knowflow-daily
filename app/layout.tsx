import Link from 'next/link'
import type { ReactNode } from 'react'
import './globals.css'

export const metadata = {
  title: 'KnowFlow · 热点解读',
  description: '发现值得了解的热点，顺着来源读懂事件。',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <div className="shell">
            <Link className="wordmark" href="/">
              KnowFlow
            </Link>
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}

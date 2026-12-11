'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  loadKnowledgeProfile,
  subscribeKnowledgeProfile,
} from '../lib/client/knowledge-profile'

export function HeaderNav() {
  const [readCount, setReadCount] = useState(0)

  useEffect(() => {
    const sync = () => {
      setReadCount(loadKnowledgeProfile().reads.length)
    }
    sync()
    return subscribeKnowledgeProfile(sync)
  }, [])

  return (
    <nav className="site-nav" aria-label="主导航">
      <Link className="site-nav-link" href="/">
        昨日日刊
      </Link>
      <Link className="site-nav-link" href="/labs">
        互动实验室
      </Link>
      <Link className="site-nav-link" href="/archive">
        往期日刊
      </Link>
      <Link className="site-nav-link" href="/explore">
        知识图谱
      </Link>
      <Link className="site-nav-link site-nav-profile" href="/profile">
        <span>我的知识</span>
        {readCount > 0 && <span className="site-nav-badge">{readCount}</span>}
      </Link>
    </nav>
  )
}

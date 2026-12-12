'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  clearKnowledgeProfile,
  type KnowledgeProfile,
  loadKnowledgeProfile,
  subscribeKnowledgeProfile,
} from '../../lib/client/knowledge-profile'
import { topicDomains } from '../../lib/discovery/categories'

const labNames: Record<string, { label: string; href: string }> = {
  'token-lens': {
    label: 'AI Token 透视镜',
    href: '/labs#token-lab',
  },
  'real-salary': {
    label: '真实时薪计算器',
    href: '/labs#salary-lab',
  },
  'compound-inflation': {
    label: '复利与通胀模拟器',
    href: '/labs#compound-lab',
  },
  'mortgage-rate': {
    label: '央行降息房贷模拟器',
    href: '/labs#mortgage-lab',
  },
  'phone-cost': {
    label: '手机内存涨价模拟器',
    href: '/labs#phone-cost-lab',
  },
  'powerbank-safety': {
    label: '充电宝航空安全检测器',
    href: '/labs#powerbank-lab',
  },
  'ucl-points': {
    label: '欧冠积分推演器',
    href: '/labs#ucl-lab',
  },
}

const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export default function ProfilePage() {
  const [profile, setProfile] = useState<KnowledgeProfile>({
    reads: [],
    quizzes: [],
    labsUsed: [],
  })
  const [hydrated, setHydrated] = useState(false)
  const [masteredCards, setMasteredCards] = useState(0)

  useEffect(() => {
    const sync = () => {
      setProfile(loadKnowledgeProfile())
      try {
        const raw = window.localStorage.getItem(
          'knowflow_mastered_flashcards_v1',
        )
        const parsed = raw ? JSON.parse(raw) : []
        setMasteredCards(Array.isArray(parsed) ? parsed.length : 0)
      } catch {
        setMasteredCards(0)
      }
      setHydrated(true)
    }
    sync()
    return subscribeKnowledgeProfile(sync)
  }, [])

  const totalReads = profile.reads.length
  const totalLabs = Object.keys(labNames).length
  const completedLabs = profile.labsUsed.filter((id) => id in labNames).length
  const domainCounts = topicDomains.map((domain) => ({
    domain,
    count: profile.reads.filter((r) => r.domain === domain).length,
  }))
  const activeDomains = domainCounts.filter((d) => d.count > 0).length
  const maxDomainCount = Math.max(1, ...domainCounts.map((d) => d.count))

  return (
    <main className="shell home profile-page">
      <Link className="back-link" href="/">
        返回今日早报
      </Link>
      <div className="home-intro">
        <p className="home-edition-badge">无需登录 · 本地自动沉淀</p>
        <h1>我的知识档案</h1>
        <p className="home-tagline">
          把刷过的短暂热点，变成你看得见的长期知识积累。
        </p>
      </div>

      <section className="profile-kpis" aria-label="学习统计">
        <div className="profile-kpi">
          <span>已读懂热点</span>
          <strong>{hydrated ? totalReads : 0} 篇</strong>
        </div>
        <div className="profile-kpi">
          <span>已掌握闪卡</span>
          <strong>{hydrated ? masteredCards : 0} 张</strong>
          <small>零基础白话常识</small>
        </div>
        <div className="profile-kpi">
          <span>互动实验室</span>
          <strong>
            {hydrated ? completedLabs : 0} / {totalLabs}
          </strong>
          <small>已亲手推演</small>
        </div>
        <div className="profile-kpi">
          <span>涉猎领域</span>
          <strong>{hydrated ? activeDomains : 0} / 5</strong>
          <small>跨领域知识覆盖</small>
        </div>
      </section>

      <section className="profile-section" aria-labelledby="domains-heading">
        <h2 id="domains-heading">领域知识分布</h2>
        <div className="profile-domain-bars">
          {domainCounts.map(({ domain, count }) => (
            <div key={domain} className="profile-domain-row">
              <span className="profile-domain-name">{domain}</span>
              <div className="profile-domain-track">
                <div
                  className="profile-domain-fill"
                  style={{
                    width: `${count > 0 ? Math.max(8, Math.round((count / maxDomainCount) * 100)) : 0}%`,
                  }}
                />
              </div>
              <span className="profile-domain-count">{count} 篇</span>
            </div>
          ))}
        </div>
      </section>

      <section className="profile-section" aria-labelledby="labs-heading">
        <h2 id="labs-heading">互动知识实验室进度</h2>
        <div className="profile-labs-grid">
          {Object.entries(labNames).map(([id, info]) => {
            const done = profile.labsUsed.includes(id)
            return (
              <Link
                key={id}
                href={info.href}
                className="profile-lab-chip"
                data-done={done || undefined}
                prefetch={false}
              >
                <span>{done ? '✅' : '🧪'}</span>
                <span>{info.label}</span>
                <span className="profile-lab-status">
                  {done ? '已体验' : '去试玩 →'}
                </span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="profile-section" aria-labelledby="history-heading">
        <div className="profile-section-head">
          <h2 id="history-heading">最近读懂的热点与知识点</h2>
          {totalReads > 0 && (
            <button
              type="button"
              className="reset-filter-button"
              onClick={() => clearKnowledgeProfile()}
            >
              清空本地记录
            </button>
          )}
        </div>

        {totalReads === 0 ? (
          <div className="search-empty">
            <p>
              你还没有阅读记录，回首页点开一篇热点或玩一个互动模拟器，这里会自动为你记录成长！
            </p>
            <Link className="button" href="/">
              去首页探索热点
            </Link>
          </div>
        ) : (
          <ol className="profile-history-list">
            {profile.reads.map((item) => (
              <li key={item.topicId}>
                <Link
                  className="profile-history-item"
                  href={`/topics/${item.topicId}`}
                  prefetch={false}
                >
                  <div className="profile-history-top">
                    <span className="trend-card-domain">{item.domain}</span>
                    <span className="trend-card-sources">
                      {dateFormatter.format(new Date(item.readAt))}
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  {item.concept && (
                    <p className="profile-history-concept">
                      💡 关联概念：{item.concept}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  )
}

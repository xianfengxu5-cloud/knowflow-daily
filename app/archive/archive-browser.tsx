'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  type DomainFilter,
  domainFilters,
  type TopicDomain,
} from '../../lib/discovery/categories'

export type ArchiveArticle = {
  topicId: string
  title: string
  summary?: string
  sourceCount: number
  domain: TopicDomain
  boardLabel: string
  day: string
}

export type ArchiveDayGroup = {
  day: string
  label: string
  items: ArchiveArticle[]
}

export function ArchiveBrowser({
  groups,
  initialDay,
}: {
  groups: ArchiveDayGroup[]
  initialDay?: string
}) {
  const defaultDay =
    (initialDay && groups.some((g) => g.day === initialDay)
      ? initialDay
      : groups[0]?.day) ?? ''
  const [selectedDay, setSelectedDay] = useState(defaultDay)
  const [domain, setDomain] = useState<DomainFilter>('全部')

  const activeGroup =
    groups.find((group) => group.day === selectedDay) ?? groups[0]
  const visibleItems = (activeGroup?.items ?? []).filter(
    (item) => domain === '全部' || item.domain === domain,
  )

  return (
    <div className="archive-shell">
      <section className="archive-controls" aria-label="选择往期日期与领域">
        <div className="archive-date-row" role="tablist" aria-label="日刊期号">
          {groups.map((group) => (
            <button
              key={group.day}
              type="button"
              role="tab"
              aria-selected={group.day === activeGroup?.day}
              className="board-tab-button"
              onClick={() => {
                setSelectedDay(group.day)
                setDomain('全部')
                window.history.replaceState(null, '', `?date=${group.day}`)
              }}
            >
              <span>{group.label}</span>
              <span className="board-tab-count">{group.items.length}</span>
            </button>
          ))}
        </div>

        <nav className="domain-filter-row" aria-label="按领域筛选当期内容">
          {domainFilters.map((item) => (
            <button
              key={item}
              type="button"
              className="domain-pill"
              aria-pressed={domain === item}
              onClick={() => setDomain(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </section>

      {activeGroup && (
        <section className="trending-board search-results-board">
          <div className="trending-header">
            <div className="home-intro">
              <h2>
                {activeGroup.label} · 热点日刊归档
                {domain !== '全部' ? ` · ${domain}` : ''}
              </h2>
              <p className="trending-status">
                本期共收录 {visibleItems.length}{' '}
                篇已核对深度解读（永久保留，随时回看）
              </p>
            </div>
            {domain !== '全部' && (
              <button
                type="button"
                className="reset-filter-button"
                onClick={() => setDomain('全部')}
              >
                查看当期全部
              </button>
            )}
          </div>

          {visibleItems.length > 0 ? (
            <ol className="trend-grid">
              {visibleItems.map((item, idx) => (
                <li key={item.topicId} className="trend-grid-item">
                  <Link
                    className="trend-card"
                    href={`/topics/${item.topicId}`}
                    prefetch={false}
                  >
                    <div className="trend-card-meta">
                      <div className="trend-card-badges">
                        <span className="trend-card-rank">#{idx + 1}</span>
                        <span className="trend-card-domain">{item.domain}</span>
                        <span className="trend-card-board">
                          {item.boardLabel}
                        </span>
                      </div>
                      {item.sourceCount > 0 && (
                        <span className="trend-card-sources">
                          已核对 {item.sourceCount} 篇报道
                        </span>
                      )}
                    </div>
                    <h3 className="trend-card-title">{item.title}</h3>
                    {item.summary && (
                      <p className="trend-card-summary">{item.summary}</p>
                    )}
                    <span className="trend-card-cta">阅读解读 →</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <div className="search-empty">
              <p>这一天暂时没有「{domain}」分类的热点解读。</p>
              <button
                type="button"
                className="button"
                onClick={() => setDomain('全部')}
              >
                查看当期全部热点
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

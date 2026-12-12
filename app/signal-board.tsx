'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { TopicDomain } from '../lib/discovery/categories'
import type { SignalRegion } from '../lib/discovery/signal-modules'
import type { SearchTopicItem } from './api/topics/search/route'
import { TrendList } from './trend-list'

const PAGE_SIZE = 8

export type SignalCardItem = {
  rank: number
  topicId: string
  region: SignalRegion
  sourceName: string
  title: string
  originalTitle?: string
  summary?: string
  imageUrl?: string
  publishedAt?: string
  sourceCount?: number
  metaLabel?: string
}

function formatShortDate(raw?: string) {
  if (!raw) return '往期精选'
  const m = raw.match(/(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `往期 · ${Number(m[2])}/${Number(m[3])}`
  return `往期 · ${raw}`
}

export function SignalBoard({
  items,
  domain,
  cnSourcesLabel,
  globalSourcesLabel,
  allFilterLabel = '全部',
  cnFilterLabel = '🇨🇳 国内',
  globalFilterLabel = '🌍 国际/海外',
}: {
  items: SignalCardItem[]
  domain: TopicDomain
  cnSourcesLabel: string
  globalSourcesLabel: string
  allFilterLabel?: string
  cnFilterLabel?: string
  globalFilterLabel?: string
}) {
  const [regionFilter, setRegionFilter] = useState<'all' | SignalRegion>('all')
  const [page, setPage] = useState(1)
  const [archiveItems, setArchiveItems] = useState<SignalCardItem[]>([])
  const boardTopRef = useRef<HTMLDivElement>(null)

  // 静默加载同板块往期精选，让今日与往期无缝衔接在同一套页码里
  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/api/topics/search?domain=${encodeURIComponent(domain)}&limit=36`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { items?: SearchTopicItem[] } | null) => {
          if (cancelled || !data?.items) return
          const todayIds = new Set(items.map((item) => item.topicId))
          const extra: SignalCardItem[] = data.items
            .filter((item) => !todayIds.has(item.topicId))
            .slice(0, 24)
            .map((item, idx) => ({
              rank: items.length + idx + 1,
              topicId: item.topicId,
              region: item.originalTitle ? 'global' : 'cn',
              sourceName: item.boardLabel,
              title: item.title,
              originalTitle: item.originalTitle,
              summary: item.summary,
              publishedAt: item.curatedAt,
              sourceCount: item.sourceCount,
              metaLabel: formatShortDate(item.curatedAt),
            }))
          setArchiveItems(extra)
        })
        .catch(() => undefined)
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [domain, items])

  const combined = useMemo(
    () => [...items, ...archiveItems],
    [items, archiveItems],
  )

  const cnCount = useMemo(
    () => combined.filter((item) => item.region === 'cn').length,
    [combined],
  )
  const globalCount = useMemo(
    () => combined.filter((item) => item.region === 'global').length,
    [combined],
  )

  const filtered = useMemo(() => {
    const base =
      regionFilter === 'all'
        ? combined
        : combined.filter((item) => item.region === regionFilter)
    return base.map((item, idx) => ({ ...item, rank: idx + 1 }))
  }, [combined, regionFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  )

  function goToPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(totalPages, nextPage))
    setPage(clamped)
    boardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="signal-board-body" ref={boardTopRef}>
      <div className="region-filter-bar">
        <div className="region-pills">
          <button
            type="button"
            className="region-pill"
            aria-pressed={regionFilter === 'all'}
            onClick={() => {
              setRegionFilter('all')
              setPage(1)
            }}
          >
            {allFilterLabel} ({combined.length})
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={regionFilter === 'cn'}
            onClick={() => {
              setRegionFilter('cn')
              setPage(1)
            }}
          >
            {cnFilterLabel} ({cnCount})
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={regionFilter === 'global'}
            onClick={() => {
              setRegionFilter('global')
              setPage(1)
            }}
          >
            {globalFilterLabel} ({globalCount})
          </button>
        </div>
        <p className="region-sources-hint">
          {regionFilter === 'cn'
            ? `来源：${cnSourcesLabel}`
            : regionFilter === 'global'
              ? `来源：${globalSourcesLabel}`
              : `国内：${cnSourcesLabel} · 国际：${globalSourcesLabel}`}
        </p>
      </div>

      {pageItems.length > 0 ? (
        <TrendList trends={pageItems} linkLabel="站内读中文拆解" />
      ) : (
        <p className="home-status">
          该筛选下暂时没有最新内容，请切换「全部」或稍后刷新重试。
        </p>
      )}

      {totalPages > 1 && (
        <nav className="board-pagination" aria-label="板块分页导航">
          <button
            type="button"
            className="page-nav-btn"
            disabled={safePage <= 1}
            onClick={() => goToPage(safePage - 1)}
          >
            ← 上一页
          </button>

          <div className="page-numbers">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
              (num) => (
                <button
                  key={num}
                  type="button"
                  className="page-num-btn"
                  aria-current={num === safePage ? 'page' : undefined}
                  onClick={() => goToPage(num)}
                >
                  {num}
                </button>
              ),
            )}
          </div>

          <button
            type="button"
            className="page-nav-btn"
            disabled={safePage >= totalPages}
            onClick={() => goToPage(safePage + 1)}
          >
            下一页 →
          </button>

          <span className="page-summary">
            第 {safePage} / {totalPages} 页 · 共 {filtered.length} 篇
          </span>
        </nav>
      )}
    </div>
  )
}

'use client'

import { useState } from 'react'
import type { TopicDomain } from '../lib/discovery/categories'
import type { SignalRegion } from '../lib/discovery/signal-modules'
import type { SearchTopicItem } from './api/topics/search/route'
import { TrendList } from './trend-list'

export type SignalCardItem = {
  rank: number
  topicId: string
  region: SignalRegion
  sourceName: string
  title: string
  originalTitle?: string
  summary?: string
  imageUrl?: string
  sourceCount?: number
  metaLabel?: string
}

export function SignalBoard({
  items,
  domain,
  cnSourcesLabel,
  globalSourcesLabel,
}: {
  items: SignalCardItem[]
  domain: TopicDomain
  cnSourcesLabel: string
  globalSourcesLabel: string
}) {
  const [regionFilter, setRegionFilter] = useState<'all' | SignalRegion>('all')
  const [archiveItems, setArchiveItems] = useState<SignalCardItem[]>([])
  const [archiveLoaded, setArchiveLoaded] = useState(false)
  const [loadingArchive, setLoadingArchive] = useState(false)

  const cnCount = items.filter((item) => item.region === 'cn').length
  const globalCount = items.filter((item) => item.region === 'global').length

  const filtered =
    regionFilter === 'all'
      ? items
      : items
          .filter((item) => item.region === regionFilter)
          .map((item, idx) => ({ ...item, rank: idx + 1 }))

  async function loadMoreFromArchive() {
    if (loadingArchive || archiveLoaded) return
    setLoadingArchive(true)
    try {
      const res = await fetch(
        `/api/topics/search?domain=${encodeURIComponent(domain)}&limit=28`,
      )
      if (!res.ok) return
      const data = (await res.json()) as { items?: SearchTopicItem[] }
      const existingIds = new Set(items.map((item) => item.topicId))
      const extra: SignalCardItem[] = (data.items ?? [])
        .filter((item) => !existingIds.has(item.topicId))
        .slice(0, 12)
        .map((item, idx) => ({
          rank: items.length + idx + 1,
          topicId: item.topicId,
          region: item.originalTitle ? 'global' : 'cn',
          sourceName: item.boardLabel,
          title: item.title,
          originalTitle: item.originalTitle,
          summary: item.summary,
          sourceCount: item.sourceCount,
          metaLabel: item.curatedAt
            ? `往期精选 · ${item.curatedAt}`
            : '往期精选',
        }))
      setArchiveItems(extra)
      setArchiveLoaded(true)
    } finally {
      setLoadingArchive(false)
    }
  }

  return (
    <div className="signal-board-body">
      <div className="region-filter-bar">
        <div className="region-pills">
          <button
            type="button"
            className="region-pill"
            aria-pressed={regionFilter === 'all'}
            onClick={() => setRegionFilter('all')}
          >
            全部信号 ({items.length})
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={regionFilter === 'cn'}
            onClick={() => setRegionFilter('cn')}
          >
            🇨🇳 国内一线 ({cnCount})
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={regionFilter === 'global'}
            onClick={() => setRegionFilter('global')}
          >
            🌍 海外一手 ({globalCount})
          </button>
        </div>
        <p className="region-sources-hint">
          {regionFilter === 'cn'
            ? `来源：${cnSourcesLabel}`
            : regionFilter === 'global'
              ? `来源：${globalSourcesLabel}`
              : `国内：${cnSourcesLabel} · 海外：${globalSourcesLabel}`}
        </p>
      </div>

      {filtered.length > 0 ? (
        <TrendList trends={filtered} linkLabel="站内读中文拆解" />
      ) : (
        <p className="home-status">
          该筛选下暂时没有最新内容，请切换「全部信号」或稍后刷新重试。
        </p>
      )}

      {archiveItems.length > 0 && (
        <div className="board-archive-extra">
          <h3 className="board-archive-heading">
            📚 同板块往期精选（不限昨日 · 已沉淀可直接阅读）
          </h3>
          <TrendList trends={archiveItems} linkLabel="阅读往期精选" />
        </div>
      )}

      <div className="board-archive-footer">
        {!archiveLoaded ? (
          <button
            type="button"
            className="flashcard-shuffle-btn"
            disabled={loadingArchive}
            onClick={() => void loadMoreFromArchive()}
          >
            {loadingArchive
              ? '正在翻阅往期精选库…'
              : '📂 展开更多往期精选（不限昨日）'}
          </button>
        ) : archiveItems.length === 0 ? (
          <span className="region-sources-hint">已展示该板块全部收录内容</span>
        ) : null}
      </div>
    </div>
  )
}

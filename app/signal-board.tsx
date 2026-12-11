'use client'

import { useState } from 'react'
import type { SignalRegion } from '../lib/discovery/signal-modules'
import { TrendList } from './trend-list'

export type SignalCardItem = {
  rank: number
  topicId: string
  region: SignalRegion
  sourceName: string
  title: string
  originalTitle?: string
  summary?: string
  sourceCount?: number
  metaLabel?: string
}

export function SignalBoard({
  items,
  cnSourcesLabel,
  globalSourcesLabel,
}: {
  items: SignalCardItem[]
  cnSourcesLabel: string
  globalSourcesLabel: string
}) {
  const [regionFilter, setRegionFilter] = useState<'all' | SignalRegion>('all')

  const cnCount = items.filter((item) => item.region === 'cn').length
  const globalCount = items.filter((item) => item.region === 'global').length

  const filtered =
    regionFilter === 'all'
      ? items
      : items
          .filter((item) => item.region === regionFilter)
          .map((item, idx) => ({ ...item, rank: idx + 1 }))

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
    </div>
  )
}

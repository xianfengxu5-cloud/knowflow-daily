'use client'

import { type ReactNode, useEffect, useState } from 'react'
import type { SignalModuleId } from '../lib/discovery/signal-modules'

export type BoardTabId = SignalModuleId

export type BoardTabDefinition = {
  id: BoardTabId
  icon: string
  label: string
  count: number
  panel: ReactNode
}

const validTabIds = new Set<BoardTabId>([
  'tech-product',
  'ai-research',
  'official-finance',
  'trend-deepdive',
  'fun-commonsense',
])

function readHashTab(): BoardTabId | null {
  if (typeof window === 'undefined') return null
  const raw = window.location.hash.replace(/^#/, '') as BoardTabId
  return validTabIds.has(raw) ? raw : null
}

export function BoardTabs({ tabs }: { tabs: BoardTabDefinition[] }) {
  const [activeId, setActiveId] = useState<BoardTabId>('tech-product')

  useEffect(() => {
    const syncFromHash = () => {
      const fromHash = readHashTab()
      if (fromHash) setActiveId(fromHash)
    }
    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => window.removeEventListener('hashchange', syncFromHash)
  }, [])

  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0]

  return (
    <section
      className="boards-tabbed"
      id="boards"
      aria-label="四大全球一手风向模块"
    >
      <div className="board-tabs-header">
        <div>
          <h2 className="boards-section-title">四大一手风向雷达</h2>
          <p className="boards-section-sub">
            不做外链导航站——每一条都支持站内 2 分钟看懂，随时一键切换「国内一线
            / 海外一手」
          </p>
        </div>
      </div>

      <div
        className="board-tabs-bar"
        role="tablist"
        aria-label="选择全球一手风向模块"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              className="board-tab-button"
              onClick={() => {
                setActiveId(tab.id)
                window.history.replaceState(null, '', `#${tab.id}`)
              }}
            >
              <span aria-hidden="true">{tab.icon}</span>
              <span>{tab.label}</span>
              <span className="board-tab-count">{tab.count}</span>
            </button>
          )
        })}
      </div>

      <div
        id={`panel-${activeTab.id}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab.id}`}
        className="board-tab-panel"
      >
        {activeTab.panel}
      </div>
    </section>
  )
}

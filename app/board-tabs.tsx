'use client'

import { type ReactNode, useEffect, useState } from 'react'

export type BoardTabId =
  | 'ai-frontier'
  | 'baidu'
  | 'douyin'
  | 'bilibili'
  | 'ithome'

export type BoardTabDefinition = {
  id: BoardTabId
  label: string
  count: number
  panel: ReactNode
}

const validTabIds = new Set<BoardTabId>([
  'ai-frontier',
  'baidu',
  'douyin',
  'bilibili',
  'ithome',
])

function readHashTab(): BoardTabId | null {
  if (typeof window === 'undefined') return null
  const raw = window.location.hash.replace(/^#/, '') as BoardTabId
  return validTabIds.has(raw) ? raw : null
}

export function BoardTabs({ tabs }: { tabs: BoardTabDefinition[] }) {
  const [activeId, setActiveId] = useState<BoardTabId>('ai-frontier')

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
    <section className="boards-tabbed" id="boards" aria-label="分平台热点榜单">
      <div className="board-tabs-header">
        <div>
          <h2 className="boards-section-title">分平台浏览</h2>
          <p className="boards-section-sub">
            切换下方平台，每次专注看一个榜单的 10 条精选热点
          </p>
        </div>
      </div>

      <div className="board-tabs-bar" role="tablist" aria-label="选择热点平台">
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

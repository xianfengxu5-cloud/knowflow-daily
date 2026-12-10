'use client'

import { useEffect, useState } from 'react'
import { baiduBoardUrl } from '../lib/discovery/baidu-board'
import { baiduRefreshMs, type LinkedBaiduBoard } from '../lib/discovery/types'
import { TrendList } from './trend-list'

const timeInBeijing = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export function TrendingBoard({
  initialBoard,
}: {
  initialBoard?: LinkedBaiduBoard
}) {
  const [board, setBoard] = useState(initialBoard)
  const hasInitialTrends = Boolean(initialBoard?.trends.length)

  useEffect(() => {
    const controller = new AbortController()
    let lastChecked = hasInitialTrends ? performance.now() : -Infinity
    let pending = false

    async function refresh() {
      const now = performance.now()
      if (
        document.visibilityState !== 'visible' ||
        pending ||
        now - lastChecked < baiduRefreshMs - 250
      )
        return
      lastChecked = now
      pending = true

      try {
        const response = await fetch('/api/trending', {
          cache: 'no-store',
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(12_000),
          ]),
        })
        const result: LinkedBaiduBoard = await response.json()
        if (controller.signal.aborted) return
        if (result.trends.length) {
          setBoard(result)
        } else {
          setBoard((previous) => ({
            trends: previous?.trends ?? [],
            stale: true,
          }))
        }
      } catch {
        if (!controller.signal.aborted)
          setBoard((previous) => ({
            trends: previous?.trends ?? [],
            stale: true,
          }))
      } finally {
        pending = false
      }
    }

    void refresh()
    const interval = window.setInterval(refresh, baiduRefreshMs)
    document.addEventListener('visibilitychange', refresh)

    return () => {
      controller.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [hasInitialTrends])

  const capturedAt = board?.trends[0]?.capturedAt

  return (
    <section
      className="trending-board"
      id="baidu"
      aria-labelledby="trending-heading"
    >
      <div className="trending-header">
        <div className="home-intro">
          <h2 id="trending-heading">百度实时热搜</h2>
          <p className="trending-status" role="status">
            {capturedAt ? (
              <>
                {board?.stale ? '更新延迟 · 最近获取 ' : '最近更新 '}
                <time dateTime={capturedAt}>
                  {timeInBeijing.format(new Date(capturedAt))}
                </time>
                <span>（北京时间）</span>
              </>
            ) : board ? (
              '暂时无法读取百度热搜。页面会自动重试。'
            ) : (
              '正在读取百度热搜…'
            )}
          </p>
        </div>
        <a className="trending-source" href={baiduBoardUrl}>
          百度原榜 <span aria-hidden="true">↗</span>
        </a>
      </div>
      {!!board?.trends.length && (
        <TrendList trends={board.trends} publishedOnly />
      )}
    </section>
  )
}

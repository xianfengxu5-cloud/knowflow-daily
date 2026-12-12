'use client'

import Link from 'next/link'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type DomainFilter, domainFilters } from '../lib/discovery/categories'
import type { SearchTopicItem } from './api/topics/search/route'

function formatShortDate(value?: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: 'numeric',
    day: 'numeric',
  }).format(date)
}

export function HomeExplorer({ children }: { children: ReactNode }) {
  const [domain, setDomain] = useState<DomainFilter>('全部')
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [items, setItems] = useState<SearchTopicItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const trimmedQuery = debouncedQuery.trim()
  const isFiltering = domain !== '全部' || trimmedQuery.length > 0

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query)
    }, 240)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (!isFiltering) {
      setItems([])
      setTotal(0)
      setError('')
      setLoading(false)
      return
    }

    const controller = new AbortController()
    setLoading(true)
    setError('')

    const params = new URLSearchParams()
    if (trimmedQuery) params.set('q', trimmedQuery)
    if (domain !== '全部') params.set('domain', domain)
    params.set('limit', '24')

    fetch(`/api/topics/search?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: SearchTopicItem[]
          total?: number
          error?: string
        }
        if (!res.ok) {
          throw new Error(data.error || '搜索失败，请稍后重试。')
        }
        setItems(data.items ?? [])
        setTotal(data.total ?? 0)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        setError(
          err instanceof Error ? err.message : '搜索请求失败，请稍后重试。',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [domain, trimmedQuery, isFiltering])

  function resetAll() {
    setDomain('全部')
    setQuery('')
    setDebouncedQuery('')
    inputRef.current?.focus()
  }

  return (
    <>
      <section className="home-explorer-bar" aria-label="领域筛选与站内搜索">
        <form
          className="home-search-form"
          onSubmit={(event) => {
            event.preventDefault()
            setDebouncedQuery(query)
          }}
        >
          <span className="home-search-icon" aria-hidden="true">
            ⌕
          </span>
          <input
            ref={inputRef}
            id="home-search-input"
            name="q"
            className="home-search-input"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜全站新闻、关键词或往期归档…"
            aria-label="搜索站内全部情报解读"
            onFocus={() => setShowFilters(true)}
          />
          {query && (
            <button
              className="home-search-clear"
              type="button"
              onClick={() => {
                setQuery('')
                setDebouncedQuery('')
                inputRef.current?.focus()
              }}
              aria-label="清空搜索词"
            >
              清空
            </button>
          )}
          <button
            type="button"
            className="home-filter-toggle"
            aria-expanded={showFilters || isFiltering}
            onClick={() => setShowFilters((prev) => !prev)}
          >
            {domain !== '全部' ? domain : '按板块筛选'}
          </button>
        </form>

        {(showFilters || isFiltering) && (
          <nav className="domain-filter-row" aria-label="按领域筛选热点">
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
        )}
      </section>

      {isFiltering ? (
        <section
          className="trending-board search-results-board"
          aria-live="polite"
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2>
                {trimmedQuery
                  ? `「${trimmedQuery}」的站内搜索结果`
                  : `${domain} · 站内解读`}
              </h2>
              <p className="trending-status">
                {loading
                  ? '正在检索数据库里的历史解读…'
                  : error
                    ? error
                    : `共找到 ${total} 篇已核对解读${total > items.length ? `（展示最新 ${items.length} 篇）` : ''}`}
              </p>
            </div>
            <button
              className="reset-filter-button"
              type="button"
              onClick={resetAll}
            >
              返回全部热榜
            </button>
          </div>

          {!loading && !error && items.length > 0 && (
            <ol className="trend-grid">
              {items.map((item) => {
                const dateText = formatShortDate(
                  item.curatedAt ?? item.createdAt,
                )
                return (
                  <li key={item.topicId} className="trend-grid-item">
                    <Link
                      className="trend-card"
                      href={`/topics/${item.topicId}`}
                      prefetch={false}
                    >
                      <div className="trend-card-meta">
                        <div className="trend-card-badges">
                          <span className="trend-card-domain">
                            {item.domain}
                          </span>
                          <span className="trend-card-board">
                            {item.boardLabel}
                            {dateText ? ` · ${dateText}` : ''}
                          </span>
                        </div>
                        {item.sourceCount ? (
                          <span className="trend-card-sources">
                            已核对 {item.sourceCount} 篇报道
                          </span>
                        ) : null}
                      </div>
                      <h3 className="trend-card-title">{item.title}</h3>
                      {item.originalTitle &&
                        item.originalTitle !== item.title && (
                          <p className="trend-card-subtitle">
                            {item.originalTitle}
                          </p>
                        )}
                      {item.summary && (
                        <p className="trend-card-summary">{item.summary}</p>
                      )}
                      <span className="trend-card-cta" aria-hidden="true">
                        阅读解读 →
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}

          {!loading && !error && items.length === 0 && (
            <div className="search-empty">
              <p>
                暂时没有找到符合条件的解读，可以换个关键词或切回「全部」看看。
              </p>
              <button className="button" type="button" onClick={resetAll}>
                查看全部热榜
              </button>
            </div>
          )}
        </section>
      ) : (
        children
      )}
    </>
  )
}

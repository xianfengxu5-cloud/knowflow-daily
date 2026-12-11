'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { TopicDomain } from '../../../lib/discovery/categories'
import type { SearchTopicItem } from '../../api/topics/search/route'

export function RelatedTopics({
  topicId,
  domain,
}: {
  topicId: string
  domain: TopicDomain
}) {
  const [items, setItems] = useState<SearchTopicItem[]>([])

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/topics/search?domain=${encodeURIComponent(domain)}&limit=8`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: SearchTopicItem[] } | null) => {
        if (!data?.items || controller.signal.aborted) return
        const filtered = data.items
          .filter(
            (item) =>
              item.topicId !== topicId && !item.topicId.startsWith('bili-'),
          )
          .slice(0, 3)
        setItems(filtered)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [topicId, domain])

  if (!items.length) return null

  return (
    <section
      className="related-topics-section"
      aria-labelledby="related-topics-heading"
    >
      <div className="related-topics-head">
        <div>
          <span className="briefing-eyebrow">🔗 延伸阅读</span>
          <h2 id="related-topics-heading">继续探索「{domain}」相关热点</h2>
        </div>
        <Link className="trending-source" href="/explore">
          查看完整知识图谱 →
        </Link>
      </div>
      <ol className="related-topics-grid">
        {items.map((item) => (
          <li key={item.topicId} className="trend-grid-item">
            <Link
              className="trend-card"
              href={`/topics/${item.topicId}`}
              prefetch={false}
            >
              <div className="trend-card-meta">
                <span className="trend-card-domain">{item.boardLabel}</span>
                {item.sourceCount ? (
                  <span className="trend-card-sources">
                    已核对 {item.sourceCount} 篇报道
                  </span>
                ) : null}
              </div>
              <h3 className="trend-card-title">{item.title}</h3>
              {item.originalTitle && item.originalTitle !== item.title && (
                <p className="trend-card-subtitle">{item.originalTitle}</p>
              )}
              {item.summary && (
                <p className="trend-card-summary">{item.summary}</p>
              )}
              <span className="trend-card-cta">继续阅读 →</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}

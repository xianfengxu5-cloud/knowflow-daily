import Link from 'next/link'
import { classifyTopicDomain } from '../lib/discovery/categories'
import { domainAccentIcon } from './visual-covers'

export function TrendList({
  trends,
  linkLabel = '阅读解读',
}: {
  trends: {
    title: string
    rank: number
    topicId: string
    pinned?: boolean
    summary?: string
    sourceCount?: number
    metaLabel?: string
  }[]
  linkLabel?: string
}) {
  return (
    <ol className="trend-grid">
      {trends.map(
        ({ rank, title, topicId, pinned, summary, sourceCount, metaLabel }) => {
          const domain =
            topicId.startsWith('juejin-') || topicId.startsWith('qbit-')
              ? '科技与AI'
              : classifyTopicDomain(title, summary)
          return (
            <li key={topicId} className="trend-grid-item">
              <Link
                className="trend-card"
                data-domain={domain}
                href={`/topics/${topicId}`}
                aria-label={`${pinned ? '置顶' : `第 ${rank} 名`}，${domain}，${title}，${linkLabel}`}
                prefetch={false}
              >
                <div className="trend-card-meta" aria-hidden="true">
                  <div className="trend-card-badges">
                    <span
                      className="trend-card-rank"
                      data-pinned={pinned || undefined}
                      data-top={(!pinned && rank <= 3) || undefined}
                    >
                      {pinned ? '置顶' : `#${rank}`}
                    </span>
                    <span className="trend-card-domain" data-domain={domain}>
                      {domainAccentIcon(domain)} {domain}
                    </span>
                  </div>
                  {sourceCount ? (
                    <span className="trend-card-sources">
                      已核对 {sourceCount} 篇报道
                    </span>
                  ) : metaLabel ? (
                    <span className="trend-card-sources">{metaLabel}</span>
                  ) : null}
                </div>
                <h3 className="trend-card-title">{title}</h3>
                {summary && <p className="trend-card-summary">{summary}</p>}
                <span className="trend-card-cta" aria-hidden="true">
                  {linkLabel} →
                </span>
              </Link>
            </li>
          )
        },
      )}
    </ol>
  )
}

import Link from 'next/link'
import { classifyTopicDomain } from '../lib/discovery/categories'
import type { SignalRegion } from '../lib/discovery/signal-modules'
import { ArticleHeroImage } from './article-hero-image'
import { domainAccentIcon } from './visual-covers'

export function TrendList({
  trends,
  linkLabel = '站内读中文拆解',
}: {
  trends: {
    title: string
    originalTitle?: string
    rank: number
    topicId: string
    pinned?: boolean
    region?: SignalRegion
    summary?: string
    imageUrl?: string
    publishedAt?: string
    sourceCount?: number
    sourceName?: string
    metaLabel?: string
  }[]
  linkLabel?: string
}) {
  return (
    <ol className="trend-grid">
      {trends.map(
        ({
          rank,
          title,
          originalTitle,
          topicId,
          pinned,
          region,
          summary,
          imageUrl,
          publishedAt,
          sourceCount,
          sourceName,
          metaLabel,
        }) => {
          const domain = classifyTopicDomain(title, summary ?? '', topicId)
          return (
            <li key={topicId} className="trend-grid-item">
              <Link
                className="trend-card"
                data-domain={domain}
                href={`/topics/${topicId}`}
                aria-label={`${pinned ? '置顶' : `第 ${rank} 名`}，${sourceName ?? domain}，${title}，${linkLabel}`}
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
                    {region && (
                      <span className="trend-card-region" data-region={region}>
                        {region === 'cn' ? '国内一线' : '海外一手'}
                      </span>
                    )}
                    <span className="trend-card-domain" data-domain={domain}>
                      {domainAccentIcon(domain)} {sourceName ?? domain}
                    </span>
                  </div>
                  {sourceCount ? (
                    <span className="trend-card-sources">
                      已核对 {sourceCount} 篇信源
                    </span>
                  ) : metaLabel ? (
                    <span className="trend-card-sources">{metaLabel}</span>
                  ) : null}
                </div>
                <div className="trend-card-body-row">
                  <div className="trend-card-copy">
                    <h3 className="trend-card-title">{title}</h3>
                    {originalTitle && originalTitle !== title && (
                      <p className="trend-card-subtitle">{originalTitle}</p>
                    )}
                    {summary && <p className="trend-card-summary">{summary}</p>}
                  </div>
                  {imageUrl && (
                    <ArticleHeroImage
                      src={imageUrl}
                      alt={title}
                      variant="thumb"
                    />
                  )}
                </div>
                <div className="trend-card-footer" aria-hidden="true">
                  <span className="trend-card-cta">{linkLabel} →</span>
                  {publishedAt && (
                    <span className="trend-card-date">
                      📅 {publishedAt.slice(0, 10)}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          )
        },
      )}
    </ol>
  )
}

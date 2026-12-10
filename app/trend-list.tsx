import Link from 'next/link'

export function TrendList({
  trends,
  linkLabel = '解读',
}: {
  trends: {
    title: string
    rank: number
    topicId: string
    pinned?: boolean
  }[]
  linkLabel?: string
}) {
  return (
    <ol className="trending-list">
      {trends.map(({ rank, title, topicId, pinned }) => (
        <li key={rank}>
          <Link
            className="trending-row"
            href={`/topics/${topicId}`}
            aria-label={`${pinned ? '置顶' : `第 ${rank} 名`}，${title}，${linkLabel}`}
            prefetch={false}
          >
            <span
              className="trending-rank"
              data-pinned={pinned || undefined}
              aria-hidden="true"
            >
              {pinned ? '置顶' : rank}
            </span>
            <span>{title}</span>
            <span className="trending-arrow" aria-hidden="true">
              {linkLabel} →
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

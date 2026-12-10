import Link from 'next/link'

export function TrendList({
  trends,
  publishedOnly = false,
}: {
  trends: {
    title: string
    rank: number
    topicId: string
    pinned?: boolean
    briefingStatus?: 'ready' | 'preparing'
  }[]
  publishedOnly?: boolean
}) {
  return (
    <ol className="trending-list">
      {trends.map(({ rank, title, topicId, pinned, briefingStatus }) => {
        const available = !publishedOnly || briefingStatus === 'ready'
        const label = available
          ? briefingStatus === 'ready'
            ? '阅读解读'
            : '解读'
          : briefingStatus === 'preparing'
            ? '准备中'
            : '待解读'
        const row = (
          <>
            <span
              className="trending-rank"
              data-pinned={pinned || undefined}
              aria-hidden={available || undefined}
            >
              {pinned ? '置顶' : rank}
            </span>
            <span>{title}</span>
            <span
              className="trending-arrow"
              aria-hidden={available || undefined}
            >
              {label}
              {available ? ' →' : ''}
            </span>
          </>
        )
        return (
          <li key={rank}>
            {available ? (
              <Link
                className="trending-row"
                href={`/topics/${topicId}`}
                aria-label={`${pinned ? '置顶' : `第 ${rank} 名`}，${title}，${label}`}
                prefetch={false}
              >
                {row}
              </Link>
            ) : (
              <div className="trending-row">{row}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

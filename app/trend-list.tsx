import Link from 'next/link'

export function TrendList({
  trends,
}: {
  trends: {
    title: string
    rank: number
    topicId: string
    pinned?: boolean
    briefingStatus?: 'ready' | 'preparing'
  }[]
}) {
  return (
    <ol className="trending-list">
      {trends.map(({ rank, title, topicId, pinned, briefingStatus }) => {
        const label =
          briefingStatus === 'ready'
            ? '阅读解读'
            : briefingStatus === 'preparing'
              ? '解读准备中'
              : '解读'
        return (
          <li key={rank}>
            <Link
              href={`/topics/${topicId}`}
              aria-label={`${pinned ? '置顶' : `第 ${rank} 名`}，${title}，${label}`}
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
                {label} →
              </span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

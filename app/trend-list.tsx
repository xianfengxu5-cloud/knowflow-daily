import Link from 'next/link'

export function TrendList({
  trends,
}: {
  trends: { title: string; rank: number; topicId: string; pinned?: boolean }[]
}) {
  return (
    <ol className="trending-list">
      {trends.map(({ rank, title, topicId, pinned }) => (
        <li key={rank}>
          <Link
            href={`/topics/${topicId}`}
            aria-label={`${pinned ? '置顶' : `第 ${rank} 名`}，${title}，查看解读`}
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
              解读 →
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

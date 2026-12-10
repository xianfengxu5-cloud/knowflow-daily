import type { CardPoint, KnowledgeCard } from '../../../lib/deepseek/card'

export function KnowledgeCardView({
  card,
  createdAt,
  conceptCard = false,
}: {
  card: KnowledgeCard
  createdAt: string
  conceptCard?: boolean
}) {
  const sections = [
    { title: '发生了什么', points: card.match },
    { title: '为什么值得关注', points: card.qualification },
    {
      title: conceptCard ? '带得走的知识' : '视频说法能确认吗',
      points: card.claim,
    },
  ]
  const cited = new Set(
    sections.flatMap(({ points }) => points.flatMap(({ sources }) => sources)),
  )

  function renderPoint(point: CardPoint) {
    return (
      <li key={point.text}>
        {point.text}{' '}
        {[...new Set(point.sources)].map((id) => (
          <a
            className="citation"
            key={id}
            href={`#card-source-${id}`}
            aria-label={`查看来源 ${id}`}
          >
            [{id}]
          </a>
        ))}
      </li>
    )
  }

  return (
    <section className="knowledge-card" aria-labelledby="knowledge-heading">
      <h3 id="knowledge-heading">AI 知识卡片</h3>
      <p className="topic-meta">
        保存于{' '}
        <time dateTime={createdAt}>
          {new Intl.DateTimeFormat('zh-CN', {
            timeZone: 'Asia/Shanghai',
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(createdAt))}
        </time>
      </p>
      {sections.map(({ title, points }) => (
        <div key={title}>
          <h4>{title}</h4>
          {points.length ? (
            <ul>{points.map(renderPoint)}</ul>
          ) : (
            <p>当前资料不足，见下方信息边界。</p>
          )}
        </div>
      ))}
      <div>
        <h4>信息边界</h4>
        <ul>
          {card.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </div>
      <div>
        <h4>引用来源</h4>
        <ul className="card-source-list">
          {card.sources
            .filter(({ id }) => cited.has(id))
            .map((source) => (
              <li key={source.id} id={`card-source-${source.id}`}>
                <a href={source.url}>
                  [{source.id}] {source.title}
                </a>
                <span className="topic-meta">
                  {source.hasBody ? '网页正文摘录' : '搜索摘要'}
                </span>
              </li>
            ))}
        </ul>
      </div>
    </section>
  )
}

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { baiduBoardUrl } from '../../../lib/discovery/baidu-board'
import {
  bayernSnapshotTopicId,
  douyinSnapshot,
  readDouyinSnapshotTopic,
} from '../../../lib/discovery/douyin-snapshot'
import { readLocalTopicPreview } from '../../../lib/discovery/local-topic-visual'
import {
  isBaiduTopicId,
  isDiscoveredTopicId,
} from '../../../lib/discovery/types'
import { readBaiduTopic } from '../../../lib/supabase/baidu-topics'
import { readDiscoveredTopic } from '../../../lib/supabase/discovered-topics'
import { readKnowledgeCard } from '../../../lib/supabase/knowledge-cards'
import { readSavedEvidenceSummary } from '../../../lib/supabase/topic-evidence-summaries'
import { readSavedKnowledgeCard } from '../../../lib/supabase/topic-knowledge-cards'
import { TrendNote } from '../../discover/trend-note'
import { featuredTopic } from '../../featured-topic'
import { TopicBriefing } from './topic-briefing'

export default async function DiscoveredTopicPage({
  params,
}: {
  params: Promise<{ topicId: string }>
}) {
  const { topicId } = await params
  const isBaidu = isBaiduTopicId(topicId)
  const douyin = readDouyinSnapshotTopic(topicId)
  if (isBaidu || douyin) {
    const [topic, card] = await Promise.all([
      douyin ?? readBaiduTopic(topicId),
      readKnowledgeCard(topicId).catch(() => undefined),
    ])
    if (!topic) notFound()
    const [preview, evidenceSummary, knowledgeCard] = card
      ? await Promise.all([
          readLocalTopicPreview(topicId, card),
          readSavedEvidenceSummary(topicId, card).catch(() => undefined),
          readSavedKnowledgeCard(topicId, card).catch(() => undefined),
        ])
      : []

    return (
      <main className="shell detail topic-detail">
        <Link className="back-link" href={douyin ? '/#douyin' : '/#baidu'}>
          返回热搜榜
        </Link>
        <article>
          <p className="topic-meta">
            {douyin ? '抖音热榜词条' : '百度热搜词条'}
          </p>
          <h1>{topic.title}</h1>
          {!card ? (
            <section className="detail-section" aria-label="解读状态">
              <p>
                {card === null
                  ? '这条热点的解读暂未发布。'
                  : '解读暂时无法读取，请稍后再打开。'}
              </p>
            </section>
          ) : (
            <TopicBriefing
              key={topicId}
              topicId={topicId}
              initialCard={card}
              visual={knowledgeCard ?? preview?.visual}
              evidenceSummary={evidenceSummary ?? preview?.evidenceSummary}
              autoPrepare={false}
              showPreparationStatus={false}
            />
          )}
          <section className="detail-section" aria-labelledby="trend-origin">
            <h2 id="trend-origin">榜单来源</h2>
            <a href={douyin ? douyinSnapshot.source : baiduBoardUrl}>
              {douyin ? '抖音热榜快照' : '百度热搜综合榜'}
            </a>
            {topicId === bayernSnapshotTopicId && (
              <p>
                <a href={featuredTopic.highlightsUrl}>拜仁官方比赛集锦</a>
              </p>
            )}
          </section>
        </article>
      </main>
    )
  }
  if (!isDiscoveredTopicId(topicId)) notFound()
  const [topic, card] = await Promise.all([
    readDiscoveredTopic(topicId),
    readKnowledgeCard(topicId).catch(() => undefined),
  ])
  if (!topic) notFound()
  const { candidate } = topic

  return (
    <main className="shell detail topic-detail">
      <Link className="back-link" href="/">
        返回精选热点
      </Link>
      <article>
        <p className="topic-meta">{candidate.category} · 近期值得关注</p>
        <h1>{candidate.title}</h1>
        <p className="topic-lede">{candidate.summary}</p>
        <TopicBriefing
          key={topicId}
          topicId={topicId}
          initialCard={card}
          background={candidate.why}
          takeaway={candidate.takeaway}
          autoPrepare={process.env.NODE_ENV === 'development'}
        />
        <section className="detail-section" aria-labelledby="topic-origins">
          <h2 id="topic-origins">原始资料</h2>
          {candidate.trend && <TrendNote trend={candidate.trend} />}
          <ul className="candidate-links">
            {candidate.sources.map(({ url, title }) => (
              <li key={url}>
                <a href={url}>{title}</a>
              </li>
            ))}
            {candidate.video && (
              <li>
                <a href={candidate.video.url}>
                  相关抖音视频 · {candidate.video.title}
                </a>
              </li>
            )}
          </ul>
        </section>
      </article>
    </main>
  )
}

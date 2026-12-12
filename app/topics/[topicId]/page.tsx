import Link from 'next/link'

export const revalidate = 300

import { notFound } from 'next/navigation'
import { baiduBoardUrl } from '../../../lib/discovery/baidu-board'
import {
  bayernSnapshotTopicId,
  douyinSnapshot,
  readDouyinSnapshotTopic,
} from '../../../lib/discovery/douyin-snapshot'
import {
  bilibiliBoardUrl,
  isExternalBoardTopicId,
  ithomeBoardUrl,
  juejinAiBoardUrl,
  qbitaiBoardUrl,
} from '../../../lib/discovery/external-boards'
import { readLocalTopicPreview } from '../../../lib/discovery/local-topic-visual'
import {
  GLOBAL_PLATFORM_META,
  type GlobalSignalPlatform,
  SIGNAL_MODULE_MAP,
} from '../../../lib/discovery/signal-modules'
import {
  isBaiduTopicId,
  isDiscoveredTopicId,
} from '../../../lib/discovery/types'
import { readBaiduTopic } from '../../../lib/supabase/baidu-topics'
import { readDiscoveredTopic } from '../../../lib/supabase/discovered-topics'
import { readExternalTopic } from '../../../lib/supabase/external-topics'
import { readKnowledgeCard } from '../../../lib/supabase/knowledge-cards'
import { readSavedEvidenceSummary } from '../../../lib/supabase/topic-evidence-summaries'
import { readSavedKnowledgeCard } from '../../../lib/supabase/topic-knowledge-cards'
import { ArticleHeroImage } from '../../article-hero-image'
import { TrendNote } from '../../discover/trend-note'
import { featuredTopic } from '../../featured-topic'
import { ExternalBriefingPanel } from './external-briefing-panel'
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
            {knowledgeCard
              ? ' · 精选深度版（含规则知识卡）'
              : evidenceSummary
                ? ' · 精选深度版（含多源核查台）'
                : preview?.visual
                  ? ' · 精选深度版（含规则理解图）'
                  : ''}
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
              topicTitle={topic.title}
              initialCard={card}
              visual={knowledgeCard ?? preview?.visual}
              evidenceSummary={evidenceSummary ?? preview?.evidenceSummary}
              autoPrepare={!card.card.reading}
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
  if (isExternalBoardTopicId(topicId)) {
    const [topic, card] = await Promise.all([
      readExternalTopic(topicId),
      readKnowledgeCard(topicId).catch(() => undefined),
    ])
    if (!topic) notFound()
    const isBili = topic.platform === 'bilibili'
    const isAiBoard = topic.platform === 'juejin' || topic.platform === 'qbitai'
    const isGlobal = topic.platform in GLOBAL_PLATFORM_META
    const bvid = isBili ? topicId.replace(/^bili-/, '') : ''
    const platformMeta = isGlobal
      ? (() => {
          const gp =
            GLOBAL_PLATFORM_META[topic.platform as GlobalSignalPlatform]
          const mod = SIGNAL_MODULE_MAP[gp.moduleId]
          return {
            backHref: `/#${gp.moduleId}`,
            backLabel: `返回 ${mod.icon} ${mod.label}`,
            badge:
              gp.name === mod.shortLabel
                ? `${mod.icon} ${mod.shortLabel}`
                : `${mod.icon} ${mod.shortLabel} · ${gp.name}`,
            sourceLinkLabel: gp.sourceLinkLabel,
            boardLabel: gp.boardLabel,
            boardUrl: gp.boardUrl,
          }
        })()
      : {
          bilibili: {
            backHref: '/#boards',
            backLabel: '返回全球风向首页',
            badge: 'B站全站热门',
            sourceLinkLabel: 'B站原视频链接 ↗',
            boardLabel: 'B站全站热门总榜 ↗',
            boardUrl: bilibiliBoardUrl,
          },
          ithome: {
            backHref: '/#tech-product',
            backLabel: '返回 科技·产品风向',
            badge: 'IT之家科技快讯',
            sourceLinkLabel: 'IT之家原文链接 ↗',
            boardLabel: 'IT之家官网 ↗',
            boardUrl: ithomeBoardUrl,
          },
          juejin: {
            backHref: '/#ai-research',
            backLabel: '返回 AI·学术一手',
            badge: '掘金 · AI 热门',
            sourceLinkLabel: '掘金原文链接 ↗',
            boardLabel: '掘金 AI 频道 ↗',
            boardUrl: juejinAiBoardUrl,
          },
          qbitai: {
            backHref: '/#ai-research',
            backLabel: '返回 AI·学术一手',
            badge: '量子位 · AI 最新',
            sourceLinkLabel: '量子位原文链接 ↗',
            boardLabel: '量子位官网 ↗',
            boardUrl: qbitaiBoardUrl,
          },
        }[topic.platform as 'bilibili' | 'ithome' | 'juejin' | 'qbitai']

    return (
      <main className="shell detail topic-detail">
        <Link className="back-link" href={platformMeta.backHref}>
          {platformMeta.backLabel}
        </Link>
        <article>
          <p className="topic-meta">
            {isAiBoard
              ? `AI 前沿热讯 · ${platformMeta.badge}`
              : platformMeta.badge}
            {topic.metaLabel && !topic.metaLabel.includes(platformMeta.badge)
              ? ` · ${topic.metaLabel}`
              : ''}
            {topic.curatedAt ? ` · 📅 ${topic.curatedAt}` : ''}
          </p>
          <h1>{topic.zhTitle ?? topic.title}</h1>
          {topic.zhTitle && topic.zhTitle !== topic.title && (
            <p className="topic-original-title">英文原题：{topic.title}</p>
          )}
          {!isBili && topic.imageUrl && (
            <ArticleHeroImage
              src={topic.imageUrl}
              alt={topic.zhTitle ?? topic.title}
              sourceName={platformMeta.badge}
              sourceUrl={topic.sourceUrl}
              variant="detail"
            />
          )}
          {!isBili && !card && (topic.zhSummary || topic.summary) && (
            <p className="topic-lede">{topic.zhSummary ?? topic.summary}</p>
          )}
          {isBili && bvid ? (
            <>
              <section
                className="detail-section"
                aria-labelledby="bili-player-heading"
              >
                <h2 id="bili-player-heading">站内原视频</h2>
                <div className="bili-player-wrap">
                  <iframe
                    src={`https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bvid)}&page=1&high_quality=1&danmaku=0&autoplay=0`}
                    title={topic.title}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="bili-player-note">
                  <a
                    href={topic.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    在 B站打开高清原视频 ↗
                  </a>
                </p>
              </section>
              {topic.summary && (
                <section
                  className="briefing-section briefing-card"
                  aria-labelledby="bili-desc-heading"
                >
                  <span className="briefing-eyebrow">视频原片简介</span>
                  <h2 id="bili-desc-heading">创作者与内容说明</h2>
                  <p>{topic.summary}</p>
                </section>
              )}
            </>
          ) : (
            <ExternalBriefingPanel
              topicId={topicId}
              topicTitle={topic.title}
              initialCard={card}
              isVideo={false}
            />
          )}
          <section className="detail-section" aria-labelledby="trend-origin">
            <h2 id="trend-origin">原始出处与榜单来源</h2>
            <p>
              <a
                href={topic.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {platformMeta.sourceLinkLabel}
              </a>
              {' · '}
              <a
                href={platformMeta.boardUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {platformMeta.boardLabel}
              </a>
            </p>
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
          topicTitle={candidate.title}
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

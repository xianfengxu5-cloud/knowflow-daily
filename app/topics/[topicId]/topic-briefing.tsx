'use client'

import { useEffect, useRef, useState } from 'react'
import type { CardPoint } from '../../../lib/deepseek/card'
import { wttSnapshotTopicId } from '../../../lib/discovery/douyin-snapshot'
import { preferredSourceUrl } from '../../../lib/discovery/source-url'
import {
  evidenceKinds,
  type TopicEvidenceSummary,
} from '../../../lib/discovery/topic-evidence-summary'
import type { TopicVisual } from '../../../lib/discovery/topic-visual'
import {
  baiduResearchVersion,
  isBaiduTopicId,
} from '../../../lib/discovery/types'
import type { SavedKnowledgeCard } from '../../../lib/supabase/knowledge-cards'
import { TopicFigure } from '../../topic-figure'

const evidenceLabels = {
  report: '媒体报道',
  response: '企业回应',
  investigation: '调查进展',
}

export function TopicBriefing({
  topicId,
  initialCard,
  visual,
  evidenceSummary,
  background,
  takeaway,
  autoPrepare,
  checkFollowUp = false,
  showPreparationStatus = true,
}: {
  topicId: string
  initialCard: SavedKnowledgeCard | null | undefined
  visual?: TopicVisual
  evidenceSummary?: TopicEvidenceSummary
  background?: string
  takeaway?: string
  autoPrepare: boolean
  checkFollowUp?: boolean
  showPreparationStatus?: boolean
}) {
  const [prepared, setPrepared] = useState<SavedKnowledgeCard>()
  const [error, setError] = useState('')
  const [preparationProgress, setPreparationProgress] = useState('')
  const [attempt, setAttempt] = useState(0)
  const checkpoint = useRef<
    { action: 'expand' | 'finish'; ticket: string } | undefined
  >(undefined)
  const saved = prepared ?? initialCard
  const isBaidu = isBaiduTopicId(topicId)
  const hasStory = isBaidu || topicId.startsWith('douyin-')
  const needsReading = hasStory && !!initialCard && !initialCard.card.reading
  const needsPreparation =
    autoPrepare &&
    (checkFollowUp ||
      needsReading ||
      !initialCard ||
      (isBaidu && initialCard.card.researchVersion !== baiduResearchVersion))

  // biome-ignore lint/correctness/useExhaustiveDependencies: Retrying starts a new request after a failure.
  useEffect(() => {
    if (!needsPreparation) return
    let ignore = false
    const endpoint = `/api/topics/${encodeURIComponent(topicId)}`
    type Preparation = {
      saved?: SavedKnowledgeCard
      ticket?: string
      error?: string
      expired?: boolean
    }

    async function postStep(
      action: string,
      ticket?: string,
    ): Promise<Preparation> {
      for (let poll = 0; poll <= 12 && !ignore; poll++) {
        const response = await fetch(`${endpoint}/${action}`, {
          method: 'POST',
          headers: ticket ? { 'Content-Type': 'application/json' } : undefined,
          body: ticket ? JSON.stringify({ ticket }) : undefined,
        })
        if (response.status === 202) {
          setPreparationProgress('这篇解读正在生成，完成后会自动显示…')
          await new Promise((resolve) => setTimeout(resolve, 3_000))
          continue
        }
        const result: Preparation = await response.json().catch(() => {
          if (response.status === 429)
            return { error: '解读请求较多，请一分钟后再试。' }
          throw new Error('请求中断')
        })
        if (!response.ok && !result.error) throw new Error('请求中断')
        return {
          ...result,
          expired: Boolean(ticket && response.status === 400),
        }
      }
      return { error: '这篇解读仍在生成，请稍后重试。' }
    }

    async function readAvailableCard() {
      // The server can finish saving even when the first connection is interrupted.
      for (const delay of [0, 1_000, 2_000]) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
        if (ignore) return
        const result: Preparation | undefined = await fetch(
          `${endpoint}/prepare`,
          {
            cache: 'no-store',
          },
        )
          .then((response) => response.json())
          .catch(() => undefined)
        if (result?.saved) return result.saved
      }
    }

    async function prepare() {
      try {
        let result: Preparation = checkpoint.current
          ? {}
          : initialCard &&
              needsReading &&
              !checkFollowUp &&
              (!isBaidu ||
                initialCard.card.researchVersion === baiduResearchVersion)
            ? { saved: initialCard }
            : await postStep('prepare').catch(async () => ({
                saved: await readAvailableCard(),
              }))
        if (ignore) return
        if (result.ticket)
          checkpoint.current = { action: 'expand', ticket: result.ticket }
        if (checkpoint.current?.action === 'expand') {
          setPreparationProgress('已找到首批报道，正在补查事件背景和进展…')
          result = await postStep('expand', checkpoint.current.ticket)
          if (ignore) return
          if (result.ticket)
            checkpoint.current = { action: 'finish', ticket: result.ticket }
        }
        if (checkpoint.current?.action === 'finish') {
          setPreparationProgress('资料已就绪，正在整理正文和引用…')
          result = await postStep('finish', checkpoint.current.ticket).catch(
            async () => ({
              saved: await readAvailableCard(),
            }),
          )
        }
        if (ignore) return
        if (result.expired || result.saved) checkpoint.current = undefined
        if (!result.saved) {
          setError(result.error ?? '解读暂时没有整理完成。')
          return
        }
        setPrepared(result.saved)
        if (!hasStory || result.saved.card.reading) return
        const reading: Preparation | undefined = await fetch(
          `${endpoint}/reading`,
          {
            method: 'POST',
          },
        )
          .then((response) => response.json())
          .catch(() => undefined)
        if (!ignore && reading?.saved) setPrepared(reading.saved)
      } catch {
        if (!ignore) setError('暂时没有收到完整解读。')
      }
    }
    void prepare()
    return () => {
      ignore = true
    }
  }, [topicId, needsPreparation, attempt])

  const status = showPreparationStatus && needsPreparation && !prepared && (
    <>
      <p className="topic-meta" role="status">
        {error
          ? checkFollowUp
            ? `暂时没能完成本轮核对。 ${error}`
            : initialCard
              ? `新版解读暂未完成。当前显示上一次保存的内容。${error}`
              : error
          : needsReading
            ? '正在根据已有报道梳理这篇解读的主线…'
            : checkFollowUp
              ? '正在查阅这件事的后续报道…'
              : preparationProgress ||
                '正在查阅报道，并补找事件细节和前因后果…'}
      </p>
      {error && (
        <button
          className="button"
          type="button"
          onClick={() => {
            setError('')
            setPreparationProgress('')
            setAttempt((previous) => previous + 1)
          }}
        >
          {checkFollowUp ? '重试核对' : '重试解读'}
        </button>
      )}
    </>
  )

  if (!saved) {
    return (
      <section className="topic-briefing" aria-label="热点解读">
        {background && <p>{background}</p>}
        {takeaway && <p className="briefing-concept">{takeaway}</p>}
        {status}
      </section>
    )
  }

  const { card } = saved
  const knowledgeCard =
    process.env.NODE_ENV === 'development' &&
    topicId === wttSnapshotTopicId &&
    visual?.kind === 'flow' &&
    visual.rows.length === 3
      ? visual
      : undefined
  const reading = card.reading
  const overview = reading?.lead ?? (hasStory ? card.match[0] : undefined)
  const timeline = card.timeline
  const progress = {
    id: 'progress',
    title: card.headlines?.match ?? '事件进展',
    points: hasStory && !reading ? card.match.slice(1) : card.match,
    fallback: hasStory ? undefined : background,
  }
  const attention = hasStory
    ? [
        {
          id: 'attention',
          title: card.attention?.title ?? '上榜与讨论',
          points: card.attention?.points ?? [],
          fallback:
            card.attention?.limit ??
            '这条话题曾出现在热搜榜。目前的资料还不足以追溯关注度是如何升高的。',
        },
      ]
    : []
  const context = [
    {
      id: 'background',
      title: card.headlines?.qualification ?? '事件背景',
      points: card.qualification,
      fallback: background,
    },
    {
      id: 'concept',
      title: card.headlines?.claim ?? '相关概念',
      points: card.claim,
      fallback: takeaway,
    },
  ]
  const sections = reading
    ? [...context, progress, ...attention]
    : [progress, ...attention, ...context]
  const shown = new Set([
    overview?.text,
    ...(reading?.paragraphs ?? []).map(({ text }) => text),
  ])
  const sources = new Map(card.sources.map((source) => [source.id, source]))

  function citationLinks(sourceIds: number[]) {
    return [...new Set(sourceIds)].map((id) => {
      const source = sources.get(id)
      if (!source) return null
      const href = preferredSourceUrl(source.url)
      const unencrypted = href.startsWith('http://')
      return (
        <a
          className="citation"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`查看引用 ${id} · ${source.title}${unencrypted ? '（HTTP 原文）' : ''}`}
          key={id}
        >
          [{id}]{unencrypted ? ' HTTP' : ''}
        </a>
      )
    })
  }

  function withCitations({ text, sources: sourceIds }: CardPoint) {
    return (
      <>
        {text} {citationLinks(sourceIds)}
      </>
    )
  }

  return (
    <div className="topic-briefing">
      {status}
      {overview && <p className="topic-lede">{withCitations(overview)}</p>}
      {knowledgeCard && (
        <aside className="briefing-knowledge" aria-labelledby="knowledge-title">
          <h2 id="knowledge-title">{knowledgeCard.title}</h2>
          <dl>
            {knowledgeCard.rows.map(({ label, steps, sources }) => (
              <div key={label}>
                <dt>{label.split('：', 1)[0]}</dt>
                <dd>
                  {steps.join('，')}
                  {sources && <> {citationLinks(sources)}</>}
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      )}
      {reading && (
        <section className="briefing-section" aria-labelledby="story-question">
          <h2 id="story-question">{reading.question}</h2>
          {reading.paragraphs.map((point) => (
            <p key={point.text}>{withCitations(point)}</p>
          ))}
        </section>
      )}
      {evidenceSummary && (
        <section className="briefing-evidence" aria-labelledby="evidence-title">
          <h2 id="evidence-title">消息从哪里来</h2>
          <dl>
            {evidenceKinds.map((kind) => {
              const point = evidenceSummary[kind]
              return point ? (
                <div key={kind} data-kind={kind}>
                  <dt>{evidenceLabels[kind]}</dt>
                  <dd>{withCitations(point)}</dd>
                </div>
              ) : null
            })}
          </dl>
        </section>
      )}
      {visual && !knowledgeCard && !evidenceSummary && (
        <TopicFigure visual={visual} renderSources={citationLinks} />
      )}
      {!!card.developments?.length && (
        <section
          className="briefing-section"
          aria-labelledby="story-developments"
        >
          <h2 id="story-developments">后续进展</h2>
          <ol className="briefing-timeline">
            {card.developments.map((point) => (
              <li key={`${point.publishedAt}-${point.text}`}>
                <time
                  className="briefing-timeline-when"
                  dateTime={point.publishedAt}
                >
                  {point.publishedAt} 报道
                </time>
                <p>{withCitations(point)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {sections.map(({ id, title, points, fallback }) => {
        const additional = points.filter(({ text }) => {
          if (shown.has(text)) return false
          shown.add(text)
          return true
        })
        if (!additional.length && !fallback) return null
        return (
          <section
            className={
              id === 'concept'
                ? 'briefing-section briefing-concept'
                : 'briefing-section'
            }
            key={id}
          >
            <h2>{title}</h2>
            {additional.map((point) => (
              <p key={point.text}>{withCitations(point)}</p>
            ))}
            {!additional.length && fallback && <p>{fallback}</p>}
            {id === 'attention' &&
              additional.length > 0 &&
              card.attention?.limit && (
                <p className="topic-meta">{card.attention.limit}</p>
              )}
          </section>
        )
      })}
      {!!timeline?.length && (
        <details className="briefing-details">
          <summary>查看事件时间线</summary>
          <ol className="briefing-timeline">
            {timeline.map((point) => (
              <li key={point.text}>
                <span className="briefing-timeline-when">{point.when}</span>
                <p>{withCitations(point)}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
      {card.followUpCheckedAt && (
        <p className="topic-meta">
          最近查阅后续{' '}
          <time dateTime={card.followUpCheckedAt}>
            {new Intl.DateTimeFormat('zh-CN', {
              timeZone: 'Asia/Shanghai',
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(card.followUpCheckedAt))}
          </time>
        </p>
      )}
      {card.limits.length > 0 && (
        <aside className="briefing-limits">
          {card.limits.map((limit) => (
            <p key={limit}>{limit}</p>
          ))}
        </aside>
      )}
    </div>
  )
}

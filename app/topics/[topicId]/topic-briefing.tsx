'use client'

import { useEffect, useRef, useState } from 'react'
import { recordTopicRead } from '../../../lib/client/knowledge-profile'
import type { CardPoint } from '../../../lib/deepseek/card'
import { classifyTopicDomain } from '../../../lib/discovery/categories'
import { wttSnapshotTopicId } from '../../../lib/discovery/douyin-snapshot'
import { isGlobalSignalTopicId } from '../../../lib/discovery/signal-modules'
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
import { SpeechPlayer } from '../../speech-player'
import { TopicFigure } from '../../topic-figure'
import { TopicVisualInfographic } from '../../topic-visual-infographic'
import { InlineGlossaryLookup } from './inline-glossary'
import { InteractiveLab } from './interactive-lab'
import { PosterButton } from './poster-button'
import { RelatedTopics } from './related-topics'

const evidenceLabels = {
  report: '媒体报道',
  response: '企业回应',
  investigation: '调查进展',
}

export function TopicBriefing({
  topicId,
  topicTitle = '',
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
  topicTitle?: string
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
  const [viewMode, setViewMode] = useState<'article' | 'storyboard'>('article')
  const [storyStep, setStoryStep] = useState(0)
  const [copiedConcept, setCopiedConcept] = useState(false)
  const [readingStyle, setReadingStyle] = useState<'plain' | 'pro'>('plain')
  const checkpoint = useRef<
    { action: 'expand' | 'finish'; ticket: string } | undefined
  >(undefined)
  const saved = prepared ?? initialCard
  const isBaidu = isBaiduTopicId(topicId)
  const hasStory =
    isBaidu ||
    isGlobalSignalTopicId(topicId) ||
    topicId.startsWith('douyin-') ||
    topicId.startsWith('bili-') ||
    topicId.startsWith('ithome-') ||
    topicId.startsWith('juejin-') ||
    topicId.startsWith('qbit-')
  const needsReading = hasStory && !!initialCard && !initialCard.card.reading
  const needsPreparation =
    autoPrepare &&
    (checkFollowUp ||
      needsReading ||
      !initialCard ||
      (isBaidu && initialCard.card.researchVersion !== baiduResearchVersion))

  useEffect(() => {
    try {
      const savedStyle = window.localStorage.getItem('knowflow_reading_style_v1')
      if (savedStyle === 'pro' || savedStyle === 'plain') {
        setReadingStyle(savedStyle)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  function switchReadingStyle(next: 'plain' | 'pro') {
    setReadingStyle(next)
    try {
      window.localStorage.setItem('knowflow_reading_style_v1', next)
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    if (!saved) return
    const displayTitle =
      topicTitle.trim() || saved.card.reading?.question || topicId
    const domain = classifyTopicDomain(
      displayTitle,
      saved.card.reading?.lead?.text ?? saved.card.match[0]?.text ?? '',
      topicId,
    )
    recordTopicRead({
      topicId,
      title: displayTitle,
      domain,
      concept: saved.card.headlines?.claim?.trim() || undefined,
    })
  }, [saved, topicId, topicTitle])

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
  const attention =
    hasStory && card.attention?.points?.length
      ? [
          {
            id: 'attention',
            title: card.attention.title ?? '上榜与讨论',
            points: card.attention.points,
            fallback: undefined,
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
  const isPro = readingStyle === 'pro'
  const visibleSections = isPro
    ? [progress, ...attention, ...context]
    : reading
      ? [context[1]]
      : sections
  const shown = new Set(
    isPro
      ? []
      : [
          overview?.text,
          ...(reading?.paragraphs ?? []).map(({ text }) => text),
        ],
  )
  const sources = new Map(card.sources.map((source) => [source.id, source]))
  const fullBodyCount = card.sources.filter((s) => s.hasBody).length
  const snippetCount = Math.max(0, card.sources.length - fullBodyCount)
  const fullBodyPercent = card.sources.length
    ? Math.round((fullBodyCount / card.sources.length) * 100)
    : 0
  const totalChars = [
    overview?.text ?? '',
    ...(reading?.paragraphs ?? []).map((p) => p.text),
    ...card.match.map((p) => p.text),
    ...card.qualification.map((p) => p.text),
    ...card.claim.map((p) => p.text),
  ].join('').length
  const readMinutes = Math.max(1, Math.min(8, Math.round(totalChars / 420)))
  const speechScript = [
    topicTitle || reading?.question || '',
    overview?.text ?? '',
    ...(reading?.paragraphs.map((p) => p.text) ??
      card.match.slice(0, 2).map((p) => p.text)),
    ...(card.claim.slice(0, 1).map((p) => `顺手带走一个常识：${p.text}`) ?? []),
  ]
    .filter(Boolean)
    .join('。')
  const currentDomain = classifyTopicDomain(
    topicTitle || reading?.question || '',
    overview?.text ?? card.match[0]?.text ?? '',
    topicId,
  )
  const sectionBadges: Record<string, string> = {
    background: '背景脉络',
    concept: '💡 顺手带走 1 个常识',
    progress: '来龙去脉',
    attention: '讨论焦点',
  }
  const storyboardFrames = [
    {
      act: '第 1 幕 · 发生啥了',
      title: reading?.question ?? card.headlines?.match ?? '事件核心',
      points: [
        ...(overview ? [overview] : []),
        ...(reading?.paragraphs.slice(0, 1) ?? card.match.slice(0, 1)),
      ].filter(
        (point, index, arr) =>
          arr.findIndex((item) => item.text === point.text) === index,
      ),
    },
    {
      act: '第 2 幕 · 为什么重要',
      title: card.headlines?.qualification ?? '背后的因果与背景',
      points: (card.qualification.length
        ? card.qualification
        : (reading?.paragraphs.slice(1) ?? card.match.slice(1))
      ).slice(0, 2),
    },
    {
      act: '第 3 幕 · 带走 1 个常识',
      title: card.headlines?.claim ?? '可复用的底层规律',
      points: (card.claim.length ? card.claim : card.match.slice(-1)).slice(
        0,
        2,
      ),
    },
  ].filter((frame) => frame.points.length > 0)
  const activeFrame =
    storyboardFrames[
      Math.min(storyStep, Math.max(0, storyboardFrames.length - 1))
    ]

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
    <div className="topic-briefing" data-reading-style={readingStyle}>
      {status}
      <div
        className="reading-style-bar"
        role="tablist"
        aria-label="切换阅读风格"
      >
        <div className="reading-style-copy">
          <span className="reading-style-label">阅读模式</span>
          <span className="reading-style-hint">
            {isPro
              ? '去除比喻修辞 · 逐句一手出处 + 信源边界'
              : '生活比喻 + 大白话拆解 · 2 分钟轻松看懂'}
          </span>
        </div>
        <div className="reading-style-pills">
          <button
            type="button"
            role="tab"
            className="reading-style-btn"
            aria-selected={!isPro}
            onClick={() => switchReadingStyle('plain')}
          >
            🎈 白话易懂版
          </button>
          <button
            type="button"
            role="tab"
            className="reading-style-btn"
            aria-selected={isPro}
            onClick={() => switchReadingStyle('pro')}
          >
            📑 严谨专业版
          </button>
        </div>
      </div>
      {(isPro ? card.match[0] : overview) && (
        <section className="briefing-tldr" aria-label={isPro ? '核心事实摘要' : '30 秒先看重点'}>
          <div className="briefing-tldr-bar">
            <span className="briefing-tldr-label">
              {isPro ? '📑 严谨核查摘要' : '⚡ 30 秒先看重点'}
            </span>
            <div className="briefing-tldr-actions">
              <span className="briefing-tldr-meta">
                阅读约 {readMinutes} 分钟 · 已核对 {card.sources.length} 篇报道
              </span>
              <SpeechPlayer
                text={speechScript}
                label="听本篇解读"
                compact={true}
              />
            </div>
          </div>
          <p className="briefing-tldr-text">
            {withCitations((isPro ? card.match[0] : overview) as CardPoint)}
          </p>
          {card.sources.length > 0 && (
            <div className="source-meter-box">
              <div className="source-meter-labels">
                <span>📊 信源核对透明度</span>
                <span>
                  原文正文 {fullBodyCount} 篇 · 辅助摘要 {snippetCount} 篇
                </span>
              </div>
              <div className="source-meter-track">
                <div
                  className="source-meter-full"
                  style={{ width: `${fullBodyPercent}%` }}
                />
              </div>
            </div>
          )}
        </section>
      )}
      <InteractiveLab
        topicId={topicId}
        title={topicTitle || reading?.question || ''}
      />
      {!isPro && <TopicVisualInfographic card={card} domain={currentDomain} />}
      {false && activeFrame ? (
        <section className="storyboard-card" aria-live="polite">
          <div className="storyboard-top">
            <span className="storyboard-act">{activeFrame.act}</span>
            <span className="storyboard-progress">
              {Math.min(storyStep + 1, storyboardFrames.length)} /{' '}
              {storyboardFrames.length}
            </span>
          </div>
          <h2>{activeFrame.title}</h2>
          <div className="storyboard-body">
            {activeFrame.points.map((point) => (
              <p key={point.text}>{withCitations(point)}</p>
            ))}
          </div>
          <div className="storyboard-nav">
            <button
              type="button"
              className="reset-filter-button"
              disabled={storyStep <= 0}
              onClick={() => setStoryStep((prev) => Math.max(0, prev - 1))}
            >
              ← 上一幕
            </button>
            <div className="storyboard-dots" aria-hidden="true">
              {storyboardFrames.map((frame, index) => (
                <span
                  key={frame.act}
                  className="storyboard-dot"
                  data-active={index === storyStep || undefined}
                />
              ))}
            </div>
            {storyStep < storyboardFrames.length - 1 ? (
              <button
                type="button"
                className="button storyboard-next"
                onClick={() =>
                  setStoryStep((prev) =>
                    Math.min(storyboardFrames.length - 1, prev + 1),
                  )
                }
              >
                下一幕 →
              </button>
            ) : (
              <button
                type="button"
                className="button storyboard-next"
                onClick={() => setViewMode('article')}
              >
                看完整核对版
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {knowledgeCard && (
            <aside
              className="briefing-knowledge"
              aria-labelledby="knowledge-title"
            >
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
          {!isPro && reading && (
            <section
              className="briefing-section briefing-story-card"
              aria-labelledby="story-question"
            >
              <span className="briefing-eyebrow">核心拆解</span>
              <h2 id="story-question">{reading.question}</h2>
              {reading.paragraphs.map((point) => (
                <p key={point.text}>{withCitations(point)}</p>
              ))}
            </section>
          )}
          {evidenceSummary && (
            <section
              className="briefing-evidence"
              aria-labelledby="evidence-title"
            >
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
          {visibleSections.map(({ id, title, points, fallback }) => {
            const additional = points.filter(({ text }) => {
              if (shown.has(text)) return false
              shown.add(text)
              return true
            })
            if (!additional.length && !fallback) return null
            const badge = sectionBadges[id]
            return (
              <section
                className={
                  id === 'concept'
                    ? 'briefing-section briefing-concept'
                    : 'briefing-section briefing-card'
                }
                key={id}
              >
                {badge && (
                  <div className="briefing-card-top">
                    <span className="briefing-eyebrow">{badge}</span>
                    {id === 'concept' && (
                      <div className="concept-actions">
                        <button
                          type="button"
                          className="copy-concept-btn"
                          onClick={() => {
                            const summaryText = additional
                              .map((item) => item.text)
                              .join(' ')
                            const shareText = [
                              `【KnowFlow 热点常识】${topicTitle || title}`,
                              `💡 ${title}：${summaryText || fallback || ''}`,
                              typeof window !== 'undefined'
                                ? `🔗 ${window.location.href}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join('\n')
                            void navigator.clipboard
                              ?.writeText(shareText)
                              .then(() => {
                                setCopiedConcept(true)
                                window.setTimeout(
                                  () => setCopiedConcept(false),
                                  2_200,
                                )
                              })
                              .catch(() => undefined)
                          }}
                        >
                          {copiedConcept ? '✅ 已复制' : '📋 复制知识点'}
                        </button>
                        <PosterButton
                          title={topicTitle || title}
                          conceptTitle={title}
                          conceptText={
                            additional.map((item) => item.text).join(' ') ||
                            fallback ||
                            overview?.text ||
                            ''
                          }
                          sourceCount={card.sources.length}
                        />
                      </div>
                    )}
                  </div>
                )}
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
            <section
              className="briefing-section briefing-card briefing-timeline-card"
              aria-labelledby="timeline-visual-heading"
            >
              <span className="briefing-eyebrow">📍 一图看懂事件脉络</span>
              <h2 id="timeline-visual-heading">关键时间线节点</h2>
              <ol className="briefing-timeline">
                {timeline.map((point) => (
                  <li key={point.text}>
                    <span className="briefing-timeline-when">{point.when}</span>
                    <p>{withCitations(point)}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {card.sources.length > 0 && (
            <details className="briefing-sources-details" open={isPro}>
              <summary>
                📚 查看本篇核对的原始报道清单（共 {card.sources.length} 篇）
              </summary>
              <ol className="briefing-sources-list">
                {card.sources.map((source) => {
                  const href = preferredSourceUrl(source.url)
                  return (
                    <li key={source.id}>
                      <span className="briefing-source-num">[{source.id}]</span>
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {source.title} ↗
                      </a>
                    </li>
                  )
                })}
              </ol>
            </details>
          )}
        </>
      )}
      {!isPro && <InlineGlossaryLookup />}
      <RelatedTopics topicId={topicId} domain={currentDomain} />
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
      {isPro && card.limits.length > 0 && (
        <aside className="briefing-limits" aria-label="公开信源边界与未披露项">
          <strong className="briefing-limits-title">
            ⚠️ 公开信源边界与未披露项
          </strong>
          {card.limits.map((limit) => (
            <p key={limit}>{limit}</p>
          ))}
        </aside>
      )}
    </div>
  )
}

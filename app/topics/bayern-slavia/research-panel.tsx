'use client'

import { useState } from 'react'
import type { ResearchGroup } from '../../../lib/deepseek/research'
import type { SavedKnowledgeCard } from '../../../lib/supabase/knowledge-cards'
import { KnowledgeCardView } from './knowledge-card'

type ResearchResult = {
  groups?: ResearchGroup[]
  signature?: string
  error?: string
}

export function ResearchPanel({
  initialCard,
  topicId = 'bayern-slavia',
}: {
  initialCard: SavedKnowledgeCard | null | undefined
  topicId?: string
}) {
  const [pending, setPending] = useState(false)
  const [groups, setGroups] = useState<ResearchGroup[]>([])
  const [message, setMessage] = useState('')
  const [signature, setSignature] = useState('')
  const [newCard, setNewCard] = useState<SavedKnowledgeCard>()
  const [generating, setGenerating] = useState(false)
  const [cardMessage, setCardMessage] = useState('')
  const topicApi = `/api/topics/${encodeURIComponent(topicId)}`
  const conceptCard = topicId !== 'bayern-slavia'

  async function runSearch() {
    setPending(true)
    setMessage('正在搜索相关网页，并获取部分正文…')
    setGroups([])
    setSignature('')
    setCardMessage('')

    try {
      const response = await fetch(`${topicApi}/research`, {
        method: 'POST',
      })
      const result: ResearchResult = await response.json()
      if (!result.groups) {
        setMessage(result.error ?? '搜索请求未完成，请稍后重试。')
        return
      }

      const links = new Set(
        result.groups.flatMap(({ sources }) => sources.map(({ url }) => url)),
      )
      setGroups(result.groups)
      setSignature(result.signature ?? '')
      if (!response.ok) {
        setMessage('本次联网搜索失败，原因见下方。')
      } else {
        setMessage(
          links.size
            ? `本次找到 ${links.size} 个不同的网页。`
            : '本次没有找到可用网页。',
        )
      }
    } catch {
      setMessage('未能从本地网站收到搜索结果，请刷新页面后重试。')
    } finally {
      setPending(false)
    }
  }

  async function runGeneration() {
    setGenerating(true)
    setCardMessage('正在根据这批资料生成并保存知识卡片…')
    try {
      const response = await fetch(`${topicApi}/card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups, signature }),
      })
      const result: { saved?: SavedKnowledgeCard; error?: string } =
        await response.json()
      if (!response.ok || !result.saved) {
        setCardMessage(result.error ?? '卡片生成失败，请重试。')
        return
      }
      setNewCard(result.saved)
      setCardMessage('卡片和资料已保存。')
    } catch {
      setCardMessage('页面未收到卡片，请重试。')
    } finally {
      setGenerating(false)
    }
  }

  const savedCard = initialCard ?? newCard
  if (savedCard) {
    return (
      <section className="detail-section" aria-label="已保存的知识卡片">
        <p className="research-status" role="status">
          {initialCard ? '已从数据库读取保存的卡片。' : cardMessage}
        </p>
        <KnowledgeCardView
          card={savedCard.card}
          createdAt={savedCard.createdAt}
          conceptCard={conceptCard}
        />
      </section>
    )
  }

  return (
    <section className="detail-section" aria-labelledby="research-heading">
      <h2 id="research-heading">联网找资料</h2>
      {initialCard === undefined && (
        <p>暂时无法读取已保存的卡片，请刷新后重试。</p>
      )}
      <p>
        {conceptCard
          ? '找更多原始报道，梳理事件背景和能带走的知识。'
          : '查比赛经过、出线背景和视频里的说法。'}
      </p>
      <button
        className="button"
        type="button"
        onClick={runSearch}
        disabled={pending || generating}
      >
        {pending ? '搜索中…' : '搜索相关资料'}
      </button>
      <p className="research-status" role="status">
        {message}
      </p>

      {signature && (
        <button
          className="button"
          type="button"
          onClick={runGeneration}
          disabled={generating}
        >
          {generating ? '正在生成并保存…' : '生成并保存知识卡片'}
        </button>
      )}
      <p className="research-status" role="status">
        {cardMessage}
      </p>

      {groups.map((group) => (
        <div className="research-group" key={group.title}>
          <h3>{group.title}</h3>
          {group.sources.length ? (
            <ul className="research-results">
              {group.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url}>{source.title}</a>
                  {source.snippet && <p>{source.snippet}</p>}
                  {source.body ? (
                    <details>
                      <summary>查看正文摘录</summary>
                      <p className="research-excerpt">{source.body}</p>
                    </details>
                  ) : (
                    <p className="topic-meta">
                      {source.bodyError ?? '本次只展示搜索摘要。'}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>{group.error ?? '这组搜索没有返回可用网页。'}</p>
          )}
        </div>
      ))}
    </section>
  )
}

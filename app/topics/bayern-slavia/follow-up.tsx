'use client'

import { useState } from 'react'
import type { CardPoint, KnowledgeCard } from '../../../lib/deepseek/card'
import type { FollowUpQuestion } from './questions'

const readingLinks = {
  qualification: '看看这场对出线的影响',
  turningPoints: '回看关键失球',
  finalConcession: '回看最后两分钟',
} satisfies Record<FollowUpQuestion, string>

type Answer = {
  points: CardPoint[]
  limit: string
  sources: KnowledgeCard['sources']
}

export function FollowUp({ question }: { question?: FollowUpQuestion }) {
  const [selected, setSelected] = useState<FollowUpQuestion>()
  const [answers, setAnswers] = useState<
    Partial<Record<FollowUpQuestion, Answer>>
  >({})
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const answer = selected ? answers[selected] : undefined
  const options: FollowUpQuestion[] = question
    ? [question]
    : ['qualification', 'turningPoints']

  async function ask(question: FollowUpQuestion) {
    setSelected(question)
    setError('')
    if (answers[question]) return
    setPending(true)
    try {
      const response = await fetch('/api/topics/bayern-slavia/follow-up', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })
      const result: { answer?: Answer; error?: string } = await response.json()
      if (result.answer && response.ok) {
        setAnswers((current) => ({ ...current, [question]: result.answer }))
      } else {
        setError(result.error ?? '这次没有找到相关内容，可以再试一次。')
      }
    } catch {
      setError('暂时没能连接到网站，请再试一次。')
    } finally {
      setPending(false)
    }
  }

  return (
    <section
      className={question ? 'timeline-follow-up' : 'detail-section'}
      aria-labelledby={question ? `follow-up-${question}` : 'follow-up-heading'}
    >
      {question ? (
        <h4 id={`follow-up-${question}`}>接着看</h4>
      ) : (
        <h2 id="follow-up-heading">继续了解这场比赛</h2>
      )}
      <div className="reading-controls">
        {options.map((question) => (
          <button
            className="question-choice"
            key={question}
            type="button"
            aria-pressed={selected === question}
            disabled={pending}
            onClick={() => ask(question)}
          >
            {readingLinks[question]}
          </button>
        ))}
      </div>
      <p className="follow-up-status" role="status">
        {pending
          ? '正在查找相关资料…'
          : error || (question && answer ? '已找到相关资料。' : '')}
      </p>
      {answer && selected && (
        <div className="follow-up-answer">
          {!question && <h3>{readingLinks[selected]}</h3>}
          {answer.points.map((point) => {
            const links = (
              <ul className="answer-links">
                {answer.sources
                  .filter(({ id }) => point.sources.includes(id))
                  .map((source) => (
                    <li key={source.id}>
                      <a href={source.url}>{source.title}</a>
                    </li>
                  ))}
              </ul>
            )
            return (
              <div className="answer-point" key={point.text}>
                <p>{point.text}</p>
                {question ? (
                  <details className="inline-answer-source">
                    <summary>查看这条的出处</summary>
                    {links}
                  </details>
                ) : (
                  links
                )}
              </div>
            )
          })}
          {answer.limit && <p className="topic-meta">{answer.limit}</p>}
          {!answer.points.length && (
            <ul>
              {answer.sources.slice(0, 3).map((source) => (
                <li key={source.id}>
                  <a href={source.url}>{source.title}</a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

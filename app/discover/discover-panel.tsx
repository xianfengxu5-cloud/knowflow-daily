'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { CandidateSuggestion } from '../../lib/discovery/types'
import { TrendNote } from './trend-note'

export function DiscoverPanel() {
  const router = useRouter()
  const [suggestions, setSuggestions] = useState<CandidateSuggestion[]>([])
  const [state, setState] = useState<'ready' | 'searching' | 'selecting'>(
    'searching',
  )
  const [message, setMessage] = useState('')
  const [attempt, setAttempt] = useState(0)

  // biome-ignore lint/correctness/useExhaustiveDependencies: Retrying starts a new request after a failure.
  useEffect(() => {
    let ignore = false
    async function discover() {
      try {
        const result = await fetch('/api/discover', { method: 'POST' })
        const data: { suggestions?: CandidateSuggestion[]; error?: string } =
          await result.json()
        if (ignore) return
        if (!result.ok || !data.suggestions) {
          setMessage(data.error ?? '这次没能找到候选热点。')
          return
        }
        setSuggestions(data.suggestions)
        setMessage(
          data.suggestions.length
            ? `找到 ${data.suggestions.length} 条有报道的候选。`
            : '这轮没有找到有对应报道的体育或科技热搜。',
        )
      } catch {
        if (!ignore) setMessage('暂时没有收到搜索结果，请重试。')
      } finally {
        if (!ignore) setState('ready')
      }
    }
    void discover()
    return () => {
      ignore = true
    }
  }, [attempt])

  async function choose(suggestion: CandidateSuggestion) {
    setState('selecting')
    setMessage('正在保存选题…')
    try {
      const result = await fetch('/api/discover', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(suggestion),
      })
      const data: { path?: string; error?: string } = await result.json()
      if (result.ok && data.path) {
        router.push(data.path)
        return
      }
      setMessage(data.error ?? '选题没有保存成功，请重试。')
    } catch {
      setMessage('暂时没有收到保存结果，请重试。')
    }
    setState('ready')
  }

  return (
    <>
      <p className="research-status" role="status">
        {state === 'searching' ? '正在读取百度热搜，并查找对应报道…' : message}
      </p>
      {state === 'ready' && suggestions.length === 0 && (
        <button
          className="button"
          type="button"
          onClick={() => {
            setState('searching')
            setAttempt((previous) => previous + 1)
          }}
        >
          重新查找
        </button>
      )}
      {suggestions.map((suggestion) => {
        const { candidate } = suggestion
        return (
          <article className="candidate-story" key={candidate.sources[0].url}>
            <p className="topic-meta">{candidate.category}</p>
            <h2>{candidate.title}</h2>
            {candidate.trend && <TrendNote trend={candidate.trend} />}
            <div className="candidate-notes">
              <p>{candidate.summary}</p>
              <p>{candidate.why}</p>
              <p>{candidate.takeaway}</p>
            </div>
            <details>
              <summary>查看来源{candidate.video ? '与抖音视频' : ''}</summary>
              <ul className="candidate-links">
                {candidate.sources.map(({ title, url }) => (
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
            </details>
            <button
              className="button"
              type="button"
              disabled={state !== 'ready'}
              onClick={() => choose(suggestion)}
            >
              选中并继续解读
            </button>
          </article>
        )
      })}
    </>
  )
}

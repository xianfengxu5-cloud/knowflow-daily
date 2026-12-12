'use client'

import { useState } from 'react'
import type { Flashcard } from '../../flashcard-deck'

export function InlineGlossaryLookup() {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [card, setCard] = useState<Flashcard | null>(null)

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault()
    const clean = term.trim()
    if (!clean || loading) return
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/glossary/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term: clean }),
      })
      const data = (await res.json()) as { card?: Flashcard; error?: string }
      if (!res.ok || !data.card) {
        throw new Error(data.error || '暂时没能查到这个词的白话解释。')
      }
      setCard(data.card)
    } catch (err) {
      setError(err instanceof Error ? err.message : '查询失败，请重试。')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="inline-glossary" aria-label="随手查白话词典">
      <div className="inline-glossary-bar">
        <div>
          <strong>🃏 读到不懂的专业词？</strong>
          <span>不用切出页面到处搜索，30 秒用大白话给你讲明白</span>
        </div>
        <button
          type="button"
          className="flashcard-shuffle-btn"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? '收起查词' : '🔍 随手查个词'}
        </button>
      </div>

      {open && (
        <div className="inline-glossary-body">
          <form className="flashcard-search-row" onSubmit={handleLookup}>
            <input
              id="inline-glossary-input"
              name="inlineGlossaryTerm"
              className="flashcard-search-input"
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="输入文章里看不懂的名词（如：便利溢价、微调、算力、通缩）…"
              aria-label="输入文章中不懂的专业词"
            />
            <button
              type="submit"
              className="flashcard-ai-btn"
              disabled={loading || !term.trim()}
            >
              {loading ? '拆解中…' : '✨ 30秒讲懂'}
            </button>
          </form>

          {error && <p className="flashcard-error">{error}</p>}

          {card && (
            <div className="inline-glossary-result">
              <div className="flashcard-top-row">
                <span className="flashcard-tag">{card.tag} · 30 秒白话</span>
              </div>
              <h3>{card.question}</h3>
              <p className="flashcard-metaphor">{card.metaphor}</p>
              <p className="flashcard-takeaway">💡 {card.takeaway}</p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

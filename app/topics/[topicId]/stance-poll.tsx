'use client'

import { useEffect, useState } from 'react'
import type { TopicDomain } from '../../../lib/discovery/categories'

type PollConfig = {
  question: string
  leftLabel: string
  rightLabel: string
  baseLeft: number
  baseRight: number
}

function buildPoll(
  topicId: string,
  title: string,
  domain: TopicDomain,
): PollConfig {
  const t = title.toLowerCase()
  if (
    topicId === 'baidu-9b8fa1ba8738c830d42a' ||
    topicId === 'baidu-e17a66f77506398ddb56' ||
    (t.includes('内存') && t.includes('涨'))
  ) {
    return {
      question: '面对上游内存成本暴涨，你更接受手机厂商哪种做法？',
      leftLabel: '宁愿涨价，也要守住高配体验',
      rightLabel: '先稳住原价，配置够用就行',
      baseLeft: 64,
      baseRight: 88,
    }
  }
  if (topicId === 'baidu-0c310bb4812226415085' || t.includes('充电宝')) {
    return {
      question: '对于“拟禁止在飞机飞行途中用充电宝”，你的态度是？',
      leftLabel: '航空安全第一，完全支持严管',
      rightLabel: '长途航班太依赖充电，希望有折中方案',
      baseLeft: 112,
      baseRight: 54,
    }
  }
  if (domain === '科技与AI') {
    return {
      question: '看完这项 AI / 科技动态，你觉得它会怎样影响你的日常？',
      leftLabel: '会明显改变工作学习方式，值得马上学',
      rightLabel: '还在早期炒概念阶段，先观望一阵',
      baseLeft: 89,
      baseRight: 57,
    }
  }
  if (domain === '财经与职场') {
    return {
      question: '从普通学生和职场人视角看，这件事给你的信号更偏哪一边？',
      leftLabel: '是值得警惕的风险/成本压力',
      rightLabel: '背后藏着新的机会或行业拐点',
      baseLeft: 76,
      baseRight: 62,
    }
  }
  if (domain === '体育') {
    return {
      question: '看懂赛制规则后，你觉得这类新赛制改得怎么样？',
      leftLabel: '悬念更足、强强对话更多，更好看',
      rightLabel: '赛程太密集，对球员和新手不够友好',
      baseLeft: 84,
      baseRight: 61,
    }
  }
  return {
    question: '读完这篇多源核对解读，你觉得这件事最值得继续盯下去吗？',
    leftLabel: '值得继续蹲后续进展',
    rightLabel: '看懂核心逻辑就够了',
    baseLeft: 72,
    baseRight: 49,
  }
}

export function StancePoll({
  topicId,
  title,
  domain,
}: {
  topicId: string
  title: string
  domain: TopicDomain
}) {
  const poll = buildPoll(topicId, title, domain)
  const storageKey = `knowflow_poll_${topicId}`
  const [vote, setVote] = useState<'left' | 'right' | null>(null)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey)
      if (saved === 'left' || saved === 'right') setVote(saved)
    } catch {
      // ignore
    }
  }, [storageKey])

  function castVote(side: 'left' | 'right') {
    setVote(side)
    try {
      window.localStorage.setItem(storageKey, side)
    } catch {
      // ignore
    }
  }

  const leftVotes = poll.baseLeft + (vote === 'left' ? 1 : 0)
  const rightVotes = poll.baseRight + (vote === 'right' ? 1 : 0)
  const total = leftVotes + rightVotes
  const leftPercent = Math.round((leftVotes / total) * 100)
  const rightPercent = 100 - leftPercent

  return (
    <section className="poll-card" aria-labelledby="poll-heading">
      <div className="curiosity-header">
        <span className="poll-badge">⚖️ 你站哪一边</span>
        <span className="curiosity-sub">
          {vote ? `已有 ${total} 人表达态度` : '投一票看看大家怎么看'}
        </span>
      </div>
      <h2 id="poll-heading">{poll.question}</h2>

      <div className="poll-options">
        <button
          type="button"
          className="poll-btn"
          data-side="left"
          aria-pressed={vote === 'left'}
          onClick={() => castVote('left')}
        >
          <span>{poll.leftLabel}</span>
          {vote && <strong>{leftPercent}%</strong>}
        </button>
        <button
          type="button"
          className="poll-btn"
          data-side="right"
          aria-pressed={vote === 'right'}
          onClick={() => castVote('right')}
        >
          <span>{poll.rightLabel}</span>
          {vote && <strong>{rightPercent}%</strong>}
        </button>
      </div>

      {vote && (
        <div className="poll-bar-wrap" aria-live="polite">
          <div className="poll-bar-track">
            <div
              className="poll-bar-left"
              style={{ width: `${leftPercent}%` }}
            />
            <div
              className="poll-bar-right"
              style={{ width: `${rightPercent}%` }}
            />
          </div>
          <p className="poll-note">
            已记录你的观点：{vote === 'left' ? poll.leftLabel : poll.rightLabel}
          </p>
        </div>
      )}
    </section>
  )
}

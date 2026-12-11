'use client'

import { useState } from 'react'
import type { KnowledgeCard } from '../../../lib/deepseek/card'

type PresetQA = {
  question: string
  instantAnswer?: string
}

function buildCuriosityQuestions(
  topicId: string,
  title: string,
  card: KnowledgeCard,
): PresetQA[] {
  const t = title.toLowerCase()

  if (
    topicId === 'douyin-2026-12-09-5' ||
    topicId === 'bayern-slavia' ||
    (t.includes('拜仁') && t.includes('3:5'))
  ) {
    return [
      {
        question: '为什么欧冠改成了 36 队大联赛，不再分小组了？',
        instantAnswer:
          '以前 4 队一组的旧赛制，强队经常提前两轮出线，最后两轮变成“垃圾时间”。改成 36 队统一积分榜（瑞士轮）后，每进一球、每丢一球都会改变净胜球和排名，豪门一场大比分输球就可能掉出前 8 直通区，悬念拉满。',
      },
      {
        question: '积分相同的球队，怎么决定谁排在前面？',
        instantAnswer:
          '在欧冠联赛阶段，如果多支球队积分相同，最优先比的就是「净胜球」（总进球减总失球），其次比总进球数和客场进球数。所以拜仁 3:5 输球不仅丢了 3 分，还净亏 2 个净胜球，相当于被对手“双重暴击”。',
      },
      {
        question: '掉进 9–24 名的附加赛，对强队来说有多麻烦？',
        instantAnswer:
          '前 8 名可以直接休息两周、以逸待劳等 16 强；而第 9–24 名必须在联赛最密集的冬天多踢两场两回合生死战，不仅体能消耗大、容易受伤，还可能抽到同样发挥失常的其他豪门提前火拼。',
      },
    ]
  }

  if (
    topicId === 'baidu-9b8fa1ba8738c830d42a' ||
    topicId === 'baidu-e17a66f77506398ddb56' ||
    (t.includes('内存') && t.includes('涨'))
  ) {
    return [
      {
        question: '手机内存为什么会突然在一年内涨价近 4 倍？',
        instantAnswer:
          '核心推手是 AI 大模型爆发。三星、海力士、美光等存储巨头把大量产线优先拿去造更赚钱的 AI 服务器高带宽内存（HBM），留给普通手机内存（DRAM/闪存）的产能变少，供不应求直接把采购价推上天。',
      },
      {
        question: '涨价的钱被谁赚走了？普通消费者现在买划算吗？',
        instantAnswer:
          '这波涨价的大头利润流向了上游存储芯片原厂，手机品牌反而夹在中间“两头受气”。如果手头手机还能用，可以等芯片产能释放后再换；刚需换机的话，叠加国补买中大内存版本通常比单买裸机更划算。',
      },
      {
        question: '既然内存这么贵，厂商为什么不直接出 64GB 便宜版？',
        instantAnswer:
          '现在一个微信加上系统更新和 AI 端侧模型动辄占掉几十 GB，128GB 都捉襟见肘。如果倒退回 64GB，用户买回去半年就卡顿，口碑会直接崩掉，所以厂商宁可涨价也要守住 12GB+256GB 的起步配置。',
      },
    ]
  }

  if (topicId === 'baidu-0c310bb4812226415085' || t.includes('充电宝')) {
    return [
      {
        question: '为什么充电宝只能随身带、绝对不能托运？',
        instantAnswer:
          '充电宝里的锂电池如果受到挤压或短路，可能发生“热失控”起火冒烟。如果放在客舱里，乘务员能第一时间发现并拿灭火器处理；要是藏在密闭货舱里起火，很难及时扑救，后果会严重得多。',
      },
      {
        question: '为什么以后连飞机上开机充电都要限制？',
        instantAnswer:
          '充电宝在充放电时发热量最大，也是最容易触发短路鼓包的高风险时段。近两年国内外航班发生过多起机舱内充电宝冒烟事件，因此民航监管趋势是“可以合规带上机，但飞行全程尽量别开机使用”。',
      },
      {
        question: '怎么快速看自己的充电宝有没有超过 100 Wh 红线？',
        instantAnswer:
          '记住一个懒人换算：市面上绝大多数充电宝电芯电压都是 3.7V，所以 20000mAh 约等于 74Wh（安全），27000mAh 约等于 99.9Wh（刚好卡线），只要标称容量达到 30000mAh 就一定会超过 100Wh，安检肯定拦。',
      },
    ]
  }

  const concept = card.headlines?.claim?.trim()
  const background = card.headlines?.qualification?.trim()
  return [
    {
      question: `这件事和普通学生或职场人有什么实际关系？`,
    },
    {
      question: concept
        ? `用生活里的例子，再通俗讲讲「${concept}」是什么？`
        : '这件事背后最值得记住的一个底层规律是什么？',
    },
    {
      question: background
        ? `关于「${background}」，接下来最值得关注什么变化？`
        : '这件事目前还有哪些悬而未决的地方，后续可能怎么发展？',
    },
  ]
}

export function CuriosityFollowUp({
  topicId,
  title,
  card,
}: {
  topicId: string
  title: string
  card: KnowledgeCard
}) {
  const presets = buildCuriosityQuestions(topicId, title, card)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [loadingIndex, setLoadingIndex] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function handleAsk(index: number) {
    if (
      activeIndex === index &&
      (answers[index] || presets[index].instantAnswer)
    ) {
      setActiveIndex(null)
      return
    }
    setActiveIndex(index)
    setError('')

    const preset = presets[index]
    if (preset.instantAnswer || answers[index]) return

    setLoadingIndex(index)
    try {
      const response = await fetch(
        `/api/topics/${encodeURIComponent(topicId)}/ask`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: preset.question }),
        },
      )
      const data = (await response.json()) as {
        answer?: string
        error?: string
      }
      if (!response.ok || !data.answer) {
        throw new Error(data.error || '暂时没能生成回答，请稍后重试。')
      }
      setAnswers((prev) => ({ ...prev, [index]: data.answer as string }))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '追问失败，请稍后重试。')
    } finally {
      setLoadingIndex(null)
    }
  }

  const activePreset = activeIndex !== null ? presets[activeIndex] : null
  const activeAnswer =
    activeIndex !== null
      ? (presets[activeIndex].instantAnswer ?? answers[activeIndex])
      : undefined

  return (
    <section className="curiosity-card" aria-labelledby="curiosity-heading">
      <div className="curiosity-header">
        <span className="curiosity-badge">✨ AI 好奇心追问</span>
        <span className="curiosity-sub">点一个你想继续深挖的问题</span>
      </div>
      <h2 id="curiosity-heading">看完这篇，你可能还想问：</h2>
      <div className="curiosity-list">
        {presets.map((item, index) => (
          <button
            key={item.question}
            type="button"
            className="curiosity-btn"
            aria-pressed={activeIndex === index}
            disabled={loadingIndex !== null && loadingIndex !== index}
            onClick={() => void handleAsk(index)}
          >
            <span>{item.question}</span>
            <span className="curiosity-arrow" aria-hidden="true">
              {activeIndex === index ? '收起' : '问一下 →'}
            </span>
          </button>
        ))}
      </div>

      {activeIndex !== null && (
        <div className="curiosity-answer-box" aria-live="polite">
          {loadingIndex === activeIndex ? (
            <p className="curiosity-loading">
              正在结合已核对资料为你整理大白话解答…
            </p>
          ) : error ? (
            <p className="curiosity-error">{error}</p>
          ) : activeAnswer ? (
            <>
              <p className="curiosity-answer-q">{activePreset?.question}</p>
              <p className="curiosity-answer-text">{activeAnswer}</p>
            </>
          ) : null}
        </div>
      )}
    </section>
  )
}

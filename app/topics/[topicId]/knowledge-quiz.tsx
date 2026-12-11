'use client'

import { useState } from 'react'
import { recordQuizResult } from '../../../lib/client/knowledge-profile'
import type { KnowledgeCard } from '../../../lib/deepseek/card'

type QuizItem = {
  question: string
  options: [string, string, string]
  answerIndex: number
  explanation: string
}

function buildQuizForTopic(
  topicId: string,
  title: string,
  card: KnowledgeCard,
): QuizItem {
  const t = title.toLowerCase()

  if (
    topicId === 'douyin-2026-12-09-5' ||
    topicId === 'bayern-slavia' ||
    (t.includes('拜仁') && t.includes('3:5'))
  ) {
    return {
      question:
        '欧冠联赛阶段，球队想要「直接晋级 16 强」而不必踢附加赛，需要排在全部 36 队的前多少名？',
      options: ['前 8 名', '前 16 名', '前 24 名'],
      answerIndex: 0,
      explanation:
        '正确！欧冠新赛制中，前 8 名直通 16 强，第 9–24 名必须先打两回合附加赛，第 25–36 名直接淘汰。',
    }
  }

  if (topicId === 'douyin-2026-12-09-2' || t.includes('wtt')) {
    return {
      question: 'WTT 总决赛中，选手获得「外卡」参赛资格最准确的理解是？',
      options: [
        '由主办方/赛事组织按规则额外授予的参赛名额',
        '必须先打赢 5 轮资格赛才能拿到的晋级卡',
        '只发给上一届卫冕冠军的自动保送名额',
      ],
      answerIndex: 0,
      explanation:
        '正确！外卡（Wild Card）是赛事方按既定规则直接发放的特邀参赛资格，即使不按常规积分排名通道也能入围正赛。',
    }
  }

  if (
    topicId === 'baidu-9b8fa1ba8738c830d42a' ||
    topicId === 'baidu-e17a66f77506398ddb56' ||
    (t.includes('内存') && t.includes('涨'))
  ) {
    return {
      question:
        '当上游内存芯片成本一年暴涨近 4 倍时，手机终端涨价的钱主要流向了哪里？',
      options: [
        '上游存储芯片供应链厂商',
        '线下手机零售店租金',
        '操作系统软件授权费',
      ],
      answerIndex: 0,
      explanation:
        '正确！核心元器件（DRAM/NAND 闪存）暴涨会直接抬高整机 BOM 成本，终端涨价往往只是在弥补上游芯片涨价带来的亏损。',
    }
  }

  if (topicId === 'baidu-0c310bb4812226415085' || t.includes('充电宝')) {
    return {
      question: '民航安检判断充电宝能否直接随身带上飞机，核心看哪个指标？',
      options: [
        '额定能量是否 ≤ 100 Wh（瓦时）且标识清晰',
        '充电宝外壳颜色与重量是否超过 500g',
        '充电接口是不是 Type-C 快充口',
      ],
      answerIndex: 0,
      explanation:
        '正确！民航安全标准看的是额定能量 Wh（容量 mAh × 电压 V ÷ 1000）以及清晰合规的 3C 认证标识，100 Wh 以内才可直接随身携带。',
    }
  }

  const conceptTitle = card.headlines?.claim?.trim()
  const sourceCount = card.sources.length
  return {
    question: conceptTitle
      ? `读完这篇关于「${conceptTitle}」的解读，以下哪种阅读核对方式最靠谱？`
      : '面对刚上热搜的陌生话题，KnowFlow 最推荐的“看懂一件事”路径是什么？',
    options: [
      `区分已证实事实与单方表态，并对照文内 ${sourceCount} 篇原始引用核验关键说法`,
      '只看热搜标题和评论区最高赞的一句话情绪总结',
      '默认最先发出来的自媒体爆料就是最终定论',
    ],
    answerIndex: 0,
    explanation:
      '正确！先看清事实边界与背景规则，再按需点开原始报道核对关键数字和归属，才能不被情绪和反转带偏。',
  }
}

export function KnowledgeQuiz({
  topicId,
  title,
  card,
}: {
  topicId: string
  title: string
  card: KnowledgeCard
}) {
  const quiz = buildQuizForTopic(topicId, title, card)
  const [selected, setSelected] = useState<number | null>(null)
  const answered = selected !== null
  const isCorrect = selected === quiz.answerIndex

  function handleSelect(index: number) {
    if (answered) return
    setSelected(index)
    recordQuizResult(topicId, title, index === quiz.answerIndex)
  }

  return (
    <section className="quiz-card" aria-labelledby="quiz-heading">
      <div className="quiz-header">
        <span className="quiz-badge">🎯 1 分钟知识挑战</span>
        <span className="quiz-sub">答完自动计入「我的知识档案」</span>
      </div>
      <h2 id="quiz-heading">{quiz.question}</h2>
      <div className="quiz-options">
        {quiz.options.map((option, index) => {
          const state = !answered
            ? undefined
            : index === quiz.answerIndex
              ? 'correct'
              : index === selected
                ? 'wrong'
                : 'muted'
          return (
            <button
              key={option}
              type="button"
              className="quiz-option"
              data-state={state}
              disabled={answered}
              onClick={() => handleSelect(index)}
            >
              <span className="quiz-letter">
                {String.fromCharCode(65 + index)}
              </span>
              <span>{option}</span>
            </button>
          )
        })}
      </div>
      {answered && (
        <p className="quiz-feedback" data-correct={isCorrect}>
          {isCorrect ? '🎉 答对了！' : '💡 差一点！'}
          {quiz.explanation}
        </p>
      )}
    </section>
  )
}

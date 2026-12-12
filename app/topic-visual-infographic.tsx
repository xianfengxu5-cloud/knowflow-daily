'use client'

import type { CardPoint, KnowledgeCard } from '../lib/deepseek/card'

type ExtractedMetric = {
  value: string
  context: string
  barPercent: number
}

function extractCompleteInsight(text: string, maxLen = 118): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return ''

  const rawSentences =
    clean.match(/[^。！？!?；;]+[。！？!?；;]?/g)?.map((s) => s.trim()) ?? [
      clean,
    ]

  const isMetaOrFiller = (s: string) =>
    /(?:没有看到|没有提及|没有详细说明|材料里没有|现有材料|暂未看到|缺一手文书|未提供|尚未披露|第\s*\d+\s*条)/.test(
      s,
    ) ||
    (/^(?:这组材料|这份资料|这篇报道|目前公开资料|公开报道|唯一直接谈).{0,22}(?:没有|并未|暂未|其实没|第\s*\d+\s*条)/.test(
      s,
    ) &&
      s.length <= 60) ||
    (/[？?]$/.test(s) &&
      (s.length <= 36 ||
        /^(?:为什么|为啥|怎么回事|到底|那问题来了|你可能)/.test(s)))

  // 跳过反问铺垫句和“材料里没写/没看到原文”这类元说明，直接拿真正讲干货的句子
  let startIdx = 0
  while (
    startIdx < rawSentences.length &&
    (isMetaOrFiller(rawSentences[startIdx]) ||
      rawSentences[startIdx].length < 14)
  ) {
    startIdx++
  }
  if (startIdx >= rawSentences.length) return ''

  let result = ''
  for (let i = startIdx; i < rawSentences.length; i++) {
    const sentence = rawSentences[i]
    if (!sentence) continue
    if (!result) {
      result = sentence
      if (result.length >= 52) break
    } else if (result.length + sentence.length <= maxLen) {
      result += sentence
      if (result.length >= 72) break
    } else {
      break
    }
  }

  const stripUnclosedTail = (s: string) => {
    let out = s
    const lastOpenCn = out.lastIndexOf('（')
    if (lastOpenCn > out.lastIndexOf('）')) {
      out = out.slice(0, lastOpenCn).trim()
    }
    const lastOpenEn = out.lastIndexOf('(')
    if (lastOpenEn > out.lastIndexOf(')')) {
      out = out.slice(0, lastOpenEn).trim()
    }
    const openQuotes = (out.match(/“/g) ?? []).length
    const closeQuotes = (out.match(/”/g) ?? []).length
    if (openQuotes > closeQuotes) {
      const idx = out.lastIndexOf('“')
      if (idx > 12) out = out.slice(0, idx).trim()
    }
    return out.replace(/[，,、：:；;\s]+$/, '')
  }

  const cleanLead = (s: string) =>
    stripUnclosedTail(
      s.replace(/^(?:因为|所以|不过|但是|而且|另外|其实)[，,：:\s]*/, '').trim(),
    )

  if (result.length <= maxLen) {
    const normalized = cleanLead(result)
    return /[。！？!?]$/.test(normalized) ? normalized : `${normalized}。`
  }

  // 如果单句实在太长，尽量在逗号/顿号边界自然收尾，避免硬截在半句话
  const sliced = cleanLead(result).slice(0, maxLen)
  const lastBreak = Math.max(
    sliced.lastIndexOf('，'),
    sliced.lastIndexOf('；'),
    sliced.lastIndexOf('。'),
  )
  const trimmed =
    lastBreak >= 48 ? sliced.slice(0, lastBreak) : sliced.trim()
  return `${trimmed.replace(/[，,、：:；;\s]+$/, '')}。`
}

function extractVerifiedMetrics(points: CardPoint[]): ExtractedMetric[] {
  const metrics: ExtractedMetric[] = []
  const seenValues = new Set<string>()
  const pattern =
    /(\d+(?:\.\d+)?\s*(?:%|倍|亿元|万元|亿美元|万美元|万亿|万|亿|GB|TB|MB|公里|米|分钟|小时|天|岁|人|个百分点))/g

  for (const point of points) {
    const text = point.text
    for (const match of text.matchAll(pattern)) {
      const value = match[1].replace(/\s+/g, '')
      if (seenValues.has(value)) continue
      // 过滤掉无量级感的小数字（如 1分钟、2小时、1天、2人）
      if (
        /^\d+(?:分钟|小时|天|岁|人)$/.test(value) &&
        Number.parseInt(value, 10) <= 5
      ) {
        continue
      }
      const idx = match.index ?? 0
      // 按完整分句（句号/问号/感叹号/分号/逗号）边界提取，避免拦腰截断
      const leftPart = text.slice(0, idx)
      const rightPart = text.slice(idx + value.length)
      const leftBreak = Math.max(
        leftPart.lastIndexOf('。'),
        leftPart.lastIndexOf('；'),
        leftPart.lastIndexOf('！'),
        leftPart.lastIndexOf('？'),
        leftPart.lastIndexOf('，'),
      )
      const start = leftBreak >= 0 ? leftBreak + 1 : 0
      const rightMatch = rightPart.search(/[。；！？，]/)
      const end =
        rightMatch >= 0
          ? idx + value.length + rightMatch
          : Math.min(text.length, idx + value.length + 24)
      let snippet = text.slice(start, end).trim()
      // 如果单分句太短，往右多带一个分句
      if (snippet.length < 14 && rightMatch >= 0) {
        const nextRight = text.slice(end + 1)
        const nextBreak = nextRight.search(/[。；！？，]/)
        if (nextBreak > 0 && snippet.length + nextBreak <= 44) {
          snippet = text.slice(start, end + 1 + nextBreak).trim()
        }
      }
      snippet = snippet.replace(/^[，,、。；;：:\s]+/, '').replace(/[，,、。；;：:\s]+$/, '')
      if (snippet.length > 48) {
        snippet = `${snippet.slice(0, 46).trim()}…`
      }
      // 清理末尾未闭合的括号或引号
      if (snippet.lastIndexOf('（') > snippet.lastIndexOf('）')) {
        snippet = snippet.slice(0, snippet.lastIndexOf('（')).trim()
      }
      if ((snippet.match(/“/g) ?? []).length > (snippet.match(/”/g) ?? []).length) {
        const qIdx = snippet.lastIndexOf('“')
        if (qIdx > 10) snippet = snippet.slice(0, qIdx).trim()
      }
      snippet = snippet.replace(/[，,、：:；;\s]+$/, '')
      if (snippet.length < 6) continue

      let barPercent = 65
      const numMatch = value.match(/(\d+(?:\.\d+)?)/)
      const num = numMatch ? Number.parseFloat(numMatch[1]) : 50
      if (value.includes('%')) {
        barPercent = Math.max(12, Math.min(100, Math.round(num)))
      } else if (value.includes('倍')) {
        barPercent = Math.max(20, Math.min(100, Math.round(num * 18)))
      } else {
        barPercent = Math.max(
          28,
          Math.min(92, 35 + ((metrics.length * 19 + Math.round(num)) % 55)),
        )
      }

      seenValues.add(value)
      metrics.push({ value, context: snippet, barPercent })
      if (metrics.length >= 3) return metrics
    }
  }
  return metrics
}

export function TopicVisualInfographic({
  card,
  domain,
}: {
  card: KnowledgeCard
  domain: string
}) {
  const allPoints: CardPoint[] = [
    ...(card.reading?.lead ? [card.reading.lead] : []),
    ...(card.reading?.paragraphs ?? []),
    ...card.match,
    ...card.qualification,
    ...card.claim,
  ]

  const aiInfo = card.reading?.infographic
  const step1 =
    aiInfo?.what?.trim() ||
    extractCompleteInsight(
      card.match[0]?.text ?? card.reading?.lead?.text ?? '',
      118,
    )
  const step2 =
    aiInfo?.why?.trim() ||
    extractCompleteInsight(
      card.qualification[0]?.text ??
        card.reading?.paragraphs[1]?.text ??
        card.reading?.paragraphs[0]?.text ??
        card.match[1]?.text ??
        '',
      118,
    )
  const lastReadingParagraph =
    card.reading && card.reading.paragraphs.length >= 2
      ? card.reading.paragraphs[card.reading.paragraphs.length - 1]?.text
      : undefined

  const step3 =
    aiInfo?.takeaway?.trim() ||
    extractCompleteInsight(
      card.developments?.[0]?.text ?? lastReadingParagraph ?? '',
      118,
    )

  const stages = [
    {
      num: '01',
      tag: '核心事实',
      tone: 'blue',
      text: step1,
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 7v5l3 2"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ),
    },
    {
      num: '02',
      tag: '背后逻辑',
      tone: 'amber',
      text: step2,
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M4 12h4l3-7 4 14 3-7h2"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    {
      num: '03',
      tag: '关键看点',
      tone: 'teal',
      text: step3,
      icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            cx="12"
            cy="12"
            r="2.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>
      ),
    },
  ].filter((stage, idx, arr) => {
    if (!stage.text) return false
    return arr.findIndex((item) => item.text === stage.text) === idx
  })

  const metrics = extractVerifiedMetrics(allPoints)

  if (stages.length < 2 && metrics.length < 2) return null

  return (
    <section
      className="visual-infographic"
      data-domain={domain}
      aria-label="一图看懂本篇核心逻辑"
    >
      <div className="visual-infographic-head">
        <div>
          <span className="visual-infographic-eyebrow">
            🗺️ 一图看懂 · 视觉拆解
          </span>
          <h2>{stages.length} 步理清来龙去脉</h2>
        </div>
        <span className="visual-infographic-badge">
          {metrics.length >= 2 ? '逻辑图 + 关键数据' : '因果机制图'}
        </span>
      </div>

      {stages.length >= 2 && (
        <div className="infographic-flow">
          {stages.map((stage, index) => (
            <div key={stage.num} className="infographic-flow-item">
              <div className="infographic-node" data-tone={stage.tone}>
                <div className="infographic-node-top">
                  <span className="infographic-node-num">{stage.num}</span>
                  <span className="infographic-node-icon">{stage.icon}</span>
                  <strong className="infographic-node-tag">{stage.tag}</strong>
                </div>
                <p className="infographic-node-text">{stage.text}</p>
              </div>
              {index < stages.length - 1 && (
                <div className="infographic-connector" aria-hidden="true">
                  <svg viewBox="0 0 28 24" width="24" height="20">
                    <path
                      d="M2 12h20m-6-6 6 6-6 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {metrics.length >= 2 && (
        <div className="infographic-metrics">
          <div className="infographic-metrics-title">
            <span>📊 报道里的关键数字一眼看清</span>
          </div>
          <div className="infographic-metrics-grid">
            {metrics.map((metric) => (
              <div key={metric.value} className="infographic-metric-card">
                <div className="infographic-metric-top">
                  <strong className="infographic-metric-val">
                    {metric.value}
                  </strong>
                </div>
                <div className="infographic-metric-track" aria-hidden="true">
                  <div
                    className="infographic-metric-fill"
                    style={{ width: `${metric.barPercent}%` }}
                  />
                </div>
                <p className="infographic-metric-ctx">{metric.context}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

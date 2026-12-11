'use client'

import { useMemo, useState } from 'react'
import { PhoneCostLab } from '../topics/[topicId]/interactive-lab'

function CompoundInflationLab() {
  const [monthlySave, setMonthlySave] = useState(1500)
  const [years, setYears] = useState(10)
  const [annualReturn, setAnnualReturn] = useState(6)
  const [inflation, setInflation] = useState(2.5)

  const stats = useMemo(() => {
    const months = years * 12
    const principal = monthlySave * months
    const monthlyRate = annualReturn / 100 / 12
    const nominalInvested =
      monthlyRate > 0
        ? monthlySave * (((1 + monthlyRate) ** months - 1) / monthlyRate)
        : principal
    const inflationFactor = (1 + inflation / 100) ** years
    const realCashPower = principal / inflationFactor
    const realInvestedPower = nominalInvested / inflationFactor
    const extraGained = realInvestedPower - realCashPower
    return {
      principal: Math.round(principal),
      nominalInvested: Math.round(nominalInvested),
      realCashPower: Math.round(realCashPower),
      realInvestedPower: Math.round(realInvestedPower),
      extraGained: Math.round(extraGained),
    }
  }, [monthlySave, years, annualReturn, inflation])

  const maxBar = Math.max(stats.nominalInvested, stats.principal, 1)

  return (
    <section
      className="lab-card"
      id="compound-lab"
      aria-labelledby="compound-heading"
    >
      <div className="lab-head">
        <span className="lab-badge">💰 财经通识 · 复利与通胀推演</span>
        <span className="lab-tag">拖动滑块，亲眼看懂钱包 10 年后的真相</span>
      </div>
      <h2 id="compound-heading">每月存点钱，放活期 vs 稳健理财会差多少？</h2>
      <p className="lab-desc">
        总在新闻里听“通胀”和“复利”？自己调一下每月存钱数和通胀率，看看钱放着不动会被通胀悄悄吃掉多少购买力。
      </p>

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>累计自己存下的本金</span>
          <strong>¥{stats.principal.toLocaleString()}</strong>
        </div>
        <div className="lab-stat">
          <span>只放活期 · 折合今天购买力</span>
          <strong>¥{stats.realCashPower.toLocaleString()}</strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>复利理财 · 折合今天购买力</span>
          <strong>¥{stats.realInvestedPower.toLocaleString()}</strong>
        </div>
      </div>

      <div className="lab-controls-grid">
        <label className="lab-control-group">
          <span className="lab-control-label">
            每月存钱金额：¥{monthlySave.toLocaleString()}
          </span>
          <input
            className="lab-slider"
            type="range"
            min={500}
            max={10000}
            step={500}
            value={monthlySave}
            onChange={(e) => setMonthlySave(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>¥500</span>
            <span>¥5,000</span>
            <span>¥10,000</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">坚持年限：{years} 年</span>
          <input
            className="lab-slider"
            type="range"
            min={3}
            max={30}
            step={1}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>3 年</span>
            <span>15 年</span>
            <span>30 年</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">
            预期年化收益：{annualReturn.toFixed(1)}%
          </span>
          <input
            className="lab-slider"
            type="range"
            min={1}
            max={12}
            step={0.5}
            value={annualReturn}
            onChange={(e) => setAnnualReturn(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>1% 活期</span>
            <span>6% 稳健</span>
            <span>12% 进取</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">
            假设年均通胀率：{inflation.toFixed(1)}%
          </span>
          <input
            className="lab-slider"
            type="range"
            min={0}
            max={6}
            step={0.5}
            value={inflation}
            onChange={(e) => setInflation(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>0% 无通胀</span>
            <span>2.5% 温和</span>
            <span>6% 高通胀</span>
          </div>
        </label>
      </div>

      <div className="fun-bar-group">
        <div className="fun-bar-row">
          <span>放活期（扣通胀后实际购买力）</span>
          <div className="fun-bar-track">
            <div
              className="fun-bar-fill fun-bar-muted"
              style={{
                width: `${Math.round((stats.realCashPower / maxBar) * 100)}%`,
              }}
            />
          </div>
        </div>
        <div className="fun-bar-row">
          <span>复利理财（扣通胀后实际购买力）</span>
          <div className="fun-bar-track">
            <div
              className="fun-bar-fill fun-bar-accent"
              style={{
                width: `${Math.round((stats.realInvestedPower / maxBar) * 100)}%`,
              }}
            />
          </div>
        </div>
      </div>

      <p className="lab-verdict">
        💡 结论：{years} 年后，如果你每月存 ¥{monthlySave.toLocaleString()}
        ，放在活期里会被通胀悄悄吃掉{' '}
        <strong>
          ¥{(stats.principal - stats.realCashPower).toLocaleString()}
        </strong>{' '}
        的购买力；而按 {annualReturn.toFixed(1)}% 复利积累，实际购买力能多出{' '}
        <strong>¥{stats.extraGained.toLocaleString()}</strong>（账面总额约 ¥
        {stats.nominalInvested.toLocaleString()}
        ）。这只是理想数学模型演示，不构成投资建议。
      </p>
    </section>
  )
}

function tokenizePreview(
  text: string,
): { id: string; text: string; colorIdx: number }[] {
  const tokens: { id: string; text: string; colorIdx: number }[] = []
  const matches = text.match(/[\u4e00-\u9fff]|[^\s\u4e00-\u9fff]+|\s+/g) ?? []
  let offset = 0
  for (const part of matches) {
    const start = offset
    offset += part.length
    if (/^\s+$/.test(part)) continue
    if (/^[\u4e00-\u9fff]$/.test(part)) {
      tokens.push({
        id: `${start}-${part}`,
        text: part,
        colorIdx: tokens.length % 5,
      })
    } else if (part.length > 6 && /^[A-Za-z0-9]+$/.test(part)) {
      const a = part.slice(0, 4)
      const b = part.slice(4)
      tokens.push({ id: `${start}-${a}`, text: a, colorIdx: tokens.length % 5 })
      tokens.push({
        id: `${start + 4}-${b}`,
        text: b,
        colorIdx: tokens.length % 5,
      })
    } else {
      tokens.push({
        id: `${start}-${part}`,
        text: part,
        colorIdx: tokens.length % 5,
      })
    }
  }
  return tokens
}

function TokenLensLab() {
  const [text, setText] = useState(
    '为什么 AI 大模型按 Token 收费？就像寄快递按重量算钱一样！',
  )

  const tokens = useMemo(() => tokenizePreview(text), [text])
  const estimatedTokens = Math.max(
    tokens.length,
    Math.round(
      Array.from(text).reduce(
        (sum, ch) => sum + (/[\u4e00-\u9fff]/.test(ch) ? 1.4 : 0.35),
        0,
      ),
    ),
  )
  const costDeepSeekYuan = ((estimatedTokens / 1_000_000) * 2).toFixed(6)
  const costFlagshipYuan = ((estimatedTokens / 1_000_000) * 25).toFixed(6)

  const presets = [
    '帮我写一封得体的实习转正申请邮件，语气真诚不油腻。',
    'Explain why GPU is faster than CPU for AI training in 1 sentence.',
    '美联储降息 25 个基点，对普通大学生存钱和求职有什么影响？',
  ]

  return (
    <section
      className="lab-card"
      id="token-lab"
      aria-labelledby="token-heading"
    >
      <div className="lab-head">
        <span className="lab-badge">🤖 AI 入门 · Token 透视镜</span>
        <span className="lab-tag">随便打一句话，看 AI 眼里如何“切积木”</span>
      </div>
      <h2 id="token-heading">在 AI 眼里，你输入的一句话长什么样？</h2>
      <p className="lab-desc">
        大模型其实不认识“汉字”或“单词”，它会先把你的话切成一块块彩色小积木（Token），再按积木数量计费和思考。
      </p>

      <div className="token-presets">
        {presets.map((sample) => (
          <button
            key={sample}
            type="button"
            className="lab-choice"
            onClick={() => setText(sample)}
          >
            试试：{sample.slice(0, 14)}…
          </button>
        ))}
      </div>

      <textarea
        className="token-textarea"
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 240))}
        placeholder="输入任意中文或英文句子，实时看 AI 怎么切分 Token…"
        aria-label="输入要体验 Token 切分的句子"
      />

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>输入字符数</span>
          <strong>{text.length} 字</strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>约合 Token 数</span>
          <strong>~{estimatedTokens} 个</strong>
        </div>
        <div className="lab-stat">
          <span>发给国产大模型约花</span>
          <strong>¥{costDeepSeekYuan}</strong>
        </div>
      </div>

      <output className="token-chips" aria-label="Token 切分可视化积木">
        {tokens.slice(0, 60).map((tok) => (
          <span
            key={tok.id}
            className={`token-chip token-color-${tok.colorIdx}`}
          >
            {tok.text}
          </span>
        ))}
      </output>

      <p className="lab-verdict">
        💡 小知识：中文通常 1 个字 ≈ 1.3–1.6 个
        Token，英文长单词会被拆成词根。你刚刚这句话，发给 DeepSeek
        这类高性价比模型约花 <strong>¥{costDeepSeekYuan}</strong>
        ，发给海外旗舰模型约花 <strong>¥{costFlagshipYuan}</strong>
        ——这就是为什么发 1 万字长文档会比聊一句天贵几十倍！
      </p>
    </section>
  )
}

export function InteractiveLabsSuite() {
  return (
    <div className="labs-suite-stack">
      <TokenLensLab />
      <CompoundInflationLab />
      <PhoneCostLab />
    </div>
  )
}

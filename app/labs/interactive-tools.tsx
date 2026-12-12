'use client'

import { useMemo, useState } from 'react'
import { recordLabUsed } from '../../lib/client/knowledge-profile'
import {
  PhoneCostLab,
  PowerbankSafetyLab,
  UclPointsLab,
} from '../topics/[topicId]/interactive-lab'

type LabCategory = 'all' | 'ai-tech' | 'finance-work' | 'life-rules'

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
      onPointerDown={() => recordLabUsed('compound-inflation')}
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

function RealHourlyWageLab() {
  const [grossSalary, setGrossSalary] = useState(10000)
  const [deductionPct, setDeductionPct] = useState(20)
  const [workDaysPerWeek, setWorkDaysPerWeek] = useState(5)
  const [dailyHours, setDailyHours] = useState(10)

  const stats = useMemo(() => {
    const netMonthly = Math.round(grossSalary * (1 - deductionPct / 100))
    const monthlyHours = Math.round(workDaysPerWeek * 4.33 * dailyHours)
    const hourlyWage = Math.max(1, Math.round(netMonthly / monthlyHours))
    const minutesForMilkTea = Math.max(1, Math.round((25 / hourlyWage) * 60))
    return { netMonthly, monthlyHours, hourlyWage, minutesForMilkTea }
  }, [grossSalary, deductionPct, workDaysPerWeek, dailyHours])

  return (
    <section
      className="lab-card"
      id="salary-lab"
      aria-labelledby="salary-heading"
      onPointerDown={() => recordLabUsed('real-salary')}
    >
      <div className="lab-head">
        <span className="lab-badge">💼 职场新人 · 真实时薪透视器</span>
        <span className="lab-tag">一眼看懂“高薪 996 vs 准点双休”哪个更值</span>
      </div>
      <h2 id="salary-heading">算完五险一金和通勤加班，你每小时真赚多少钱？</h2>
      <p className="lab-desc">
        校招或跳槽别只看月薪数字！把五险一金个税、每周上班天数和每天“在岗+通勤”总耗时算进去，看看你的真实时薪是多少。
      </p>

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>预计每月税后到手</span>
          <strong>¥{stats.netMonthly.toLocaleString()}</strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>你的真实时薪</span>
          <strong>¥{stats.hourlyWage} / 小时</strong>
        </div>
        <div className="lab-stat">
          <span>赚一杯 25 元奶茶要干</span>
          <strong>{stats.minutesForMilkTea} 分钟</strong>
        </div>
      </div>

      <div className="lab-controls-grid">
        <label className="lab-control-group">
          <span className="lab-control-label">
            税前月薪：¥{grossSalary.toLocaleString()}
          </span>
          <input
            className="lab-slider"
            type="range"
            min={3000}
            max={40000}
            step={1000}
            value={grossSalary}
            onChange={(e) => setGrossSalary(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>¥3k 实习</span>
            <span>¥15k</span>
            <span>¥40k</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">
            五险一金+个税扣除比例：{deductionPct}%
          </span>
          <input
            className="lab-slider"
            type="range"
            min={0}
            max={35}
            step={1}
            value={deductionPct}
            onChange={(e) => setDeductionPct(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>0% 实习免扣</span>
            <span>20% 常见</span>
            <span>35% 高税率</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">
            每周上班天数：{workDaysPerWeek} 天
          </span>
          <input
            className="lab-slider"
            type="range"
            min={4}
            max={6.5}
            step={0.5}
            value={workDaysPerWeek}
            onChange={(e) => setWorkDaysPerWeek(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>4 天</span>
            <span>5 天双休</span>
            <span>6 天单休</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">
            每天在岗 + 通勤总时长：{dailyHours} 小时
          </span>
          <input
            className="lab-slider"
            type="range"
            min={7}
            max={15}
            step={0.5}
            value={dailyHours}
            onChange={(e) => setDailyHours(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>7h 轻松</span>
            <span>10h 常规</span>
            <span>15h 极限</span>
          </div>
        </label>
      </div>

      <p className="lab-verdict">
        💡 结论：你每个月实际为这份工作投入约{' '}
        <strong>{stats.monthlyHours} 小时</strong>，折算真实时薪{' '}
        <strong>¥{stats.hourlyWage}/小时</strong>。对比 Offer
        时，把两个岗位的数字拖一遍，很多“看起来月薪高 3000 却每天多耗 3
        小时”的岗位，真实时薪反而更低！
      </p>
    </section>
  )
}

function calcMortgage(principalWan: number, annualRate: number, yrs: number) {
  const p = principalWan * 10000
  const n = yrs * 12
  const r = annualRate / 100 / 12
  const monthly = r > 0 ? (p * r * (1 + r) ** n) / ((1 + r) ** n - 1) : p / n
  const totalInterest = monthly * n - p
  return {
    monthly: Math.round(monthly),
    totalInterestWan: Number((totalInterest / 10000).toFixed(1)),
  }
}

function MortgageRateLab() {
  const [loanWan, setLoanWan] = useState(150)
  const [rate, setRate] = useState(3.5)
  const [years, setYears] = useState(30)

  const current = useMemo(
    () => calcMortgage(loanWan, rate, years),
    [loanWan, rate, years],
  )
  const lower = useMemo(
    () => calcMortgage(loanWan, Math.max(1, rate - 0.5), years),
    [loanWan, rate, years],
  )
  const savedInterestWan = Number(
    (current.totalInterestWan - lower.totalInterestWan).toFixed(1),
  )

  return (
    <section
      className="lab-card"
      id="mortgage-lab"
      aria-labelledby="mortgage-heading"
      onPointerDown={() => recordLabUsed('mortgage-rate')}
    >
      <div className="lab-head">
        <span className="lab-badge">🏠 宏观利率 · 降息省钱模拟器</span>
        <span className="lab-tag">
          联动美联储/央行降息新闻，算清 50 个基点值多少钱
        </span>
      </div>
      <h2 id="mortgage-heading">
        新闻说“降息 50 个基点（0.5%）”，到底能省几万块？
      </h2>
      <p className="lab-desc">
        央行每次宣布降息，听起来好像只降了零点几个百分点。拖动下面的贷款额与利率，看看
        30 年复利算下来能差出一辆车钱！
      </p>

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>当前每月月供（等额本息）</span>
          <strong>¥{current.monthly.toLocaleString()}</strong>
        </div>
        <div className="lab-stat">
          <span>{years} 年累计支付利息</span>
          <strong>{current.totalInterestWan} 万元</strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>利率降 0.5% 可立省总利息</span>
          <strong>{savedInterestWan} 万元</strong>
        </div>
      </div>

      <div className="lab-controls-grid">
        <label className="lab-control-group">
          <span className="lab-control-label">贷款总额：{loanWan} 万元</span>
          <input
            className="lab-slider"
            type="range"
            min={50}
            max={500}
            step={10}
            value={loanWan}
            onChange={(e) => setLoanWan(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>50 万</span>
            <span>200 万</span>
            <span>500 万</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">
            当前年利率：{rate.toFixed(2)}%
          </span>
          <input
            className="lab-slider"
            type="range"
            min={2}
            max={6}
            step={0.1}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>2.0%</span>
            <span>3.5%</span>
            <span>6.0%</span>
          </div>
        </label>

        <label className="lab-control-group">
          <span className="lab-control-label">贷款年限：{years} 年</span>
          <input
            className="lab-slider"
            type="range"
            min={10}
            max={30}
            step={5}
            value={years}
            onChange={(e) => setYears(Number(e.target.value))}
          />
          <div className="lab-slider-ticks">
            <span>10 年</span>
            <span>20 年</span>
            <span>30 年</span>
          </div>
        </label>
      </div>

      <p className="lab-verdict">
        💡 结论：贷款 {loanWan} 万、贷 {years} 年，只要利率从 {rate.toFixed(2)}%
        降到 {Math.max(1, rate - 0.5).toFixed(2)}%，每月月供就能少还{' '}
        <strong>¥{(current.monthly - lower.monthly).toLocaleString()}</strong>
        ，总利息直接省下 <strong>{savedInterestWan} 万元</strong>
        ——这就是为什么整个市场都紧盯央行降息！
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
      tokens.push({
        id: `${start}-${a}`,
        text: a,
        colorIdx: tokens.length % 5,
      })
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
      onPointerDown={() => recordLabUsed('token-lens')}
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
        id="token-lens-input"
        name="tokenInput"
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
  const [category, setCategory] = useState<LabCategory>('all')

  const showAiTech = category === 'all' || category === 'ai-tech'
  const showFinanceWork = category === 'all' || category === 'finance-work'
  const showLifeRules = category === 'all' || category === 'life-rules'

  return (
    <div className="labs-suite-stack">
      <div className="region-filter-bar">
        <div className="region-pills">
          <button
            type="button"
            className="region-pill"
            aria-pressed={category === 'all'}
            onClick={() => setCategory('all')}
          >
            🧪 全部实验室 (7)
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={category === 'ai-tech'}
            onClick={() => setCategory('ai-tech')}
          >
            🤖 AI 与科技 (2)
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={category === 'finance-work'}
            onClick={() => setCategory('finance-work')}
          >
            💰 财经与职场 (3)
          </button>
          <button
            type="button"
            className="region-pill"
            aria-pressed={category === 'life-rules'}
            onClick={() => setCategory('life-rules')}
          >
            🔋 生活与规则 (2)
          </button>
        </div>
        <p className="region-sources-hint">全部支持实时拖动推演 · 零门槛上手</p>
      </div>

      {showAiTech && <TokenLensLab />}
      {showFinanceWork && <RealHourlyWageLab />}
      {showFinanceWork && <CompoundInflationLab />}
      {showFinanceWork && <MortgageRateLab />}
      {showAiTech && <PhoneCostLab />}
      {showLifeRules && <PowerbankSafetyLab />}
      {showLifeRules && <UclPointsLab />}
    </div>
  )
}

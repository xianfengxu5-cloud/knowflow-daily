'use client'

import { useState } from 'react'
import { recordLabUsed } from '../../../lib/client/knowledge-profile'

type LabKind = 'ucl-points' | 'phone-cost' | 'powerbank-safety'

export function detectInteractiveLab(
  topicId: string,
  title: string,
): LabKind | null {
  const t = title.toLowerCase()
  if (
    topicId === 'douyin-2026-12-09-5' ||
    topicId === 'bayern-slavia' ||
    (t.includes('拜仁') && (t.includes('3:5') || t.includes('欧冠')))
  ) {
    return 'ucl-points'
  }
  if (
    topicId === 'baidu-9b8fa1ba8738c830d42a' ||
    topicId === 'baidu-e17a66f77506398ddb56' ||
    topicId === 'baidu-5d5d540a0bc88cb4210d' ||
    (t.includes('内存') && (t.includes('涨价') || t.includes('暴涨'))) ||
    (t.includes('小米') && t.includes('5499'))
  ) {
    return 'phone-cost'
  }
  if (
    topicId === 'baidu-0c310bb4812226415085' ||
    (t.includes('充电宝') && (t.includes('飞机') || t.includes('航空')))
  ) {
    return 'powerbank-safety'
  }
  return null
}

type MatchOutcome = 'win' | 'draw' | 'loss'

const outcomePoints: Record<MatchOutcome, number> = {
  win: 3,
  draw: 1,
  loss: 0,
}

export function UclPointsLab() {
  const basePoints = 8
  const referenceLine = 16
  const [round7, setRound7] = useState<MatchOutcome>('win')
  const [round8, setRound8] = useState<MatchOutcome>('draw')

  const totalPoints = basePoints + outcomePoints[round7] + outcomePoints[round8]
  const gap = Math.max(0, referenceLine - totalPoints)
  const percent = Math.min(100, Math.round((totalPoints / 18) * 100))

  function choose(round: 7 | 8, value: MatchOutcome) {
    recordLabUsed('ucl-points')
    if (round === 7) setRound7(value)
    else setRound8(value)
  }

  return (
    <section className="lab-card" id="ucl-lab" aria-labelledby="lab-title-ucl">
      <div className="lab-header">
        <span className="lab-badge">🧪 KnowFlow · 互动知识实验室</span>
        <span className="lab-tag">体育规则推演</span>
      </div>
      <h2 id="lab-title-ucl">如果你是拜仁主教练，最后两轮还能拿到多少积分？</h2>
      <p className="lab-desc">
        欧冠新赛制下，联赛阶段前 8 名直通 16 强，9–24
        名要踢附加赛。点选后两轮胜平负，看看拜仁距离 16
        分历史直通参考线还差多少：
      </p>

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>当前积分</span>
          <strong>{basePoints} 分</strong>
        </div>
        <div className="lab-stat">
          <span>剩余比赛</span>
          <strong>2 场</strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>最终预测积分</span>
          <strong>{totalPoints} 分</strong>
        </div>
      </div>

      <div className="lab-controls-grid">
        <div className="lab-control-group">
          <span className="lab-control-label">第七轮比赛结果</span>
          <div className="lab-segmented">
            {(['win', 'draw', 'loss'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className="lab-choice"
                aria-pressed={round7 === item}
                onClick={() => choose(7, item)}
              >
                {item === 'win'
                  ? '胜利 (+3)'
                  : item === 'draw'
                    ? '平局 (+1)'
                    : '失败 (+0)'}
              </button>
            ))}
          </div>
        </div>
        <div className="lab-control-group">
          <span className="lab-control-label">第八轮比赛结果</span>
          <div className="lab-segmented">
            {(['win', 'draw', 'loss'] as const).map((item) => (
              <button
                key={item}
                type="button"
                className="lab-choice"
                aria-pressed={round8 === item}
                onClick={() => choose(8, item)}
              >
                {item === 'win'
                  ? '胜利 (+3)'
                  : item === 'draw'
                    ? '平局 (+1)'
                    : '失败 (+0)'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lab-meter">
        <div className="lab-meter-labels">
          <span>0 分</span>
          <span>当前预测：{totalPoints} 分</span>
          <span>直通参考线：16 分</span>
        </div>
        <div className="lab-meter-track">
          <div className="lab-meter-fill" style={{ width: `${percent}%` }} />
          <div
            className="lab-meter-marker"
            style={{ left: `${Math.round((16 / 18) * 100)}%` }}
            title="16 分参考线"
          />
        </div>
      </div>

      <p className="lab-verdict">
        {totalPoints >= 14
          ? `就算最后两轮全胜拿到 ${totalPoints} 分，距离 16 分历史直通参考线仍差 ${gap} 分——想直通必须看其他球队脸色并拼净胜球，大概率要做好踢附加赛的准备。`
          : totalPoints >= 11
            ? `按照你的推演，最终获得 ${totalPoints} 分，距离 16 分直通参考线还差 ${gap} 分。直通希望基本渺茫，核心目标会变成稳住前 24 名的附加赛席位。`
            : `如果只拿到 ${totalPoints} 分（距 16 分线差 ${gap} 分），不仅无缘直通，甚至连附加赛资格都会面临淘汰风险。`}
      </p>
      <p className="lab-footnote">
        注：实际晋级线取决于全部 36
        支球队的最终积分与净胜球排名规则，此处为帮助理解赛制的推演模型。
      </p>
    </section>
  )
}

export function PhoneCostLab() {
  const [memoryMultiplier, setMemoryMultiplier] = useState(4.0)
  const [withSubsidy, setWithSubsidy] = useState(true)

  const retailPrice = 5499
  const baseMemoryCost = 360
  const memoryCost = Math.round(baseMemoryCost * memoryMultiplier)
  const otherHardwareCost = 3450
  const channelAndRd = 650
  const totalCost = memoryCost + otherHardwareCost + channelAndRd
  const grossMargin = retailPrice - totalCost
  const userPays = withSubsidy ? retailPrice - 500 : retailPrice
  const memoryShare = Math.round((memoryCost / totalCost) * 100)

  return (
    <section
      className="lab-card"
      id="phone-cost-lab"
      aria-labelledby="lab-title-phone"
    >
      <div className="lab-header">
        <span className="lab-badge">🧪 KnowFlow · 互动知识实验室</span>
        <span className="lab-tag">商业成本变量模拟</span>
      </div>
      <h2 id="lab-title-phone">
        内存涨价近 4 倍，手机厂商为什么“卖得贵还喊亏”？
      </h2>
      <p className="lab-desc">
        拖动下方内存成本涨幅滑块，看看存储芯片涨价如何一步步吞掉一台 5499
        元旗舰手机的利润空间：
      </p>

      <div className="lab-controls-grid">
        <div className="lab-control-group">
          <label className="lab-control-label" htmlFor="memory-slider">
            内存采购成本倍率：<strong>{memoryMultiplier.toFixed(1)} 倍</strong>
            （约 ¥{memoryCost} / 台）
          </label>
          <input
            id="memory-slider"
            className="lab-slider"
            type="range"
            min="1"
            max="4.5"
            step="0.5"
            value={memoryMultiplier}
            onChange={(event) => {
              recordLabUsed('phone-cost')
              setMemoryMultiplier(Number(event.target.value))
            }}
          />
          <div className="lab-slider-ticks">
            <span>1.0x（去年）</span>
            <span>2.5x</span>
            <span>4.0x（本轮涨价）</span>
            <span>4.5x</span>
          </div>
        </div>

        <div className="lab-control-group">
          <span className="lab-control-label">消费者购机补贴</span>
          <div className="lab-segmented">
            <button
              type="button"
              className="lab-choice"
              aria-pressed={withSubsidy}
              onClick={() => {
                recordLabUsed('phone-cost')
                setWithSubsidy(true)
              }}
            >
              叠加国补 (-¥500)
            </button>
            <button
              type="button"
              className="lab-choice"
              aria-pressed={!withSubsidy}
              onClick={() => {
                recordLabUsed('phone-cost')
                setWithSubsidy(false)
              }}
            >
              无补贴原价
            </button>
          </div>
        </div>
      </div>

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>估算整机成本</span>
          <strong>¥{totalCost}</strong>
        </div>
        <div className="lab-stat">
          <span>内存占比</span>
          <strong>{memoryShare}%</strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>消费者到手价</span>
          <strong>¥{userPays}</strong>
        </div>
      </div>

      <p className="lab-verdict">
        {grossMargin < 0
          ? `当内存暴涨至 ${memoryMultiplier.toFixed(1)} 倍时，单台估算成本已达 ¥${totalCost}，即便定价 ¥${retailPrice}，厂商每卖一台账面仍倒贴约 ¥${Math.abs(grossMargin)}——涨价的钱几乎全流向了上游存储芯片厂商。`
          : grossMargin < 300
            ? `内存涨到 ${memoryMultiplier.toFixed(1)} 倍后，整机毛利被压缩到仅剩约 ¥${grossMargin}（不足 6%），一旦算上售后和营销，基本处于盈亏边缘。`
            : `当内存处于 ${memoryMultiplier.toFixed(1)} 倍正常区间时，单台毛利空间约 ¥${grossMargin}，厂商不需要靠大幅涨价就能维持正常研发与渠道运转。`}
      </p>
      <p className="lab-footnote">
        注：器件成本为结合公开行业拆解比例构建的教学示意模型，用于直观理解供应链涨价如何传导至终端定价。
      </p>
    </section>
  )
}

export function PowerbankSafetyLab() {
  const [capacity, setCapacity] = useState(20000)
  const [voltage, setVoltage] = useState(3.7)
  const [has3C, setHas3C] = useState(true)
  const [inFlightUse, setInFlightUse] = useState(false)

  const wattHours = Number(((capacity * voltage) / 1000).toFixed(1))

  let statusLevel: 'ok' | 'warn' | 'block' = 'ok'
  let verdict = ''
  if (!has3C) {
    statusLevel = 'block'
    verdict =
      '禁止登机：民航规定充电宝必须有清晰完整的 3C 认证标识与额定能量标注，无标识或已召回型号一律不得携带。'
  } else if (wattHours > 160) {
    statusLevel = 'block'
    verdict = `严禁携带：额定能量达到 ${wattHours} Wh，超过民航 160 Wh 上限，既不能随身带也不能托运。`
  } else if (wattHours > 100) {
    statusLevel = 'warn'
    verdict = `需提前审批：额定能量 ${wattHours} Wh 落在 100–160 Wh 区间，必须经航空公司批准且每人限带 2 块，仅限随身携带。`
  } else if (inFlightUse) {
    statusLevel = 'warn'
    verdict = `可随身携带（${wattHours} Wh ≤ 100 Wh），但按新规趋势，在飞行途中给手机充电或给充电宝自身充电将被限制，建议登机前充满电并全程关闭电源。`
  } else {
    statusLevel = 'ok'
    verdict = `合规可随身携带：额定能量 ${wattHours} Wh ≤ 100 Wh 且具备 3C 标识，无需审批，但严禁放入托运行李！`
  }

  return (
    <section
      className="lab-card"
      id="powerbank-lab"
      aria-labelledby="lab-title-powerbank"
    >
      <div className="lab-header">
        <span className="lab-badge">🧪 KnowFlow · 互动知识实验室</span>
        <span className="lab-tag">航空安全规则检测</span>
      </div>
      <h2 id="lab-title-powerbank">
        你的充电宝能带上飞机吗？3 秒算清 Wh 额定能量
      </h2>
      <p className="lab-desc">
        安检不看“毫安时 (mAh)”，只看“瓦时 (Wh) = 容量 × 电压 ÷
        1000”。调一下你的充电宝参数，马上看结论：
      </p>

      <div className="lab-controls-grid">
        <div className="lab-control-group">
          <span className="lab-control-label">电芯标称容量 (mAh)</span>
          <div className="lab-segmented">
            {[10000, 20000, 27000, 30000].map((val) => (
              <button
                key={val}
                type="button"
                className="lab-choice"
                aria-pressed={capacity === val}
                onClick={() => {
                  recordLabUsed('powerbank-safety')
                  setCapacity(val)
                }}
              >
                {val / 1000}k
              </button>
            ))}
          </div>
        </div>

        <div className="lab-control-group">
          <span className="lab-control-label">标称电压 & 3C 认证</span>
          <div className="lab-segmented">
            <button
              type="button"
              className="lab-choice"
              aria-pressed={voltage === 3.7}
              onClick={() => {
                recordLabUsed('powerbank-safety')
                setVoltage(3.7)
              }}
            >
              3.7V (常见)
            </button>
            <button
              type="button"
              className="lab-choice"
              aria-pressed={voltage === 5}
              onClick={() => {
                recordLabUsed('powerbank-safety')
                setVoltage(5)
              }}
            >
              5V
            </button>
            <button
              type="button"
              className="lab-choice"
              aria-pressed={has3C}
              onClick={() => {
                recordLabUsed('powerbank-safety')
                setHas3C((prev) => !prev)
              }}
            >
              {has3C ? '有 3C 标识' : '无 3C 标识'}
            </button>
          </div>
        </div>
      </div>

      <div className="lab-toggle-row">
        <label className="lab-checkbox">
          <input
            type="checkbox"
            checked={inFlightUse}
            onChange={(event) => {
              recordLabUsed('powerbank-safety')
              setInFlightUse(event.target.checked)
            }}
          />
          <span>打算在飞行途中开机给手机充电</span>
        </label>
      </div>

      <div className="lab-stats-row">
        <div className="lab-stat">
          <span>换算公式</span>
          <strong>
            {capacity} × {voltage} ÷ 1000
          </strong>
        </div>
        <div className="lab-stat lab-stat-accent">
          <span>额定能量</span>
          <strong>{wattHours} Wh</strong>
        </div>
        <div className="lab-stat">
          <span>直带红线</span>
          <strong>≤ 100 Wh</strong>
        </div>
      </div>

      <p className="lab-verdict" data-level={statusLevel}>
        {verdict}
      </p>
    </section>
  )
}

export function InteractiveLab({
  topicId,
  title,
}: {
  topicId: string
  title: string
}) {
  const kind = detectInteractiveLab(topicId, title)
  if (!kind) return null
  if (kind === 'ucl-points') return <UclPointsLab />
  if (kind === 'phone-cost') return <PhoneCostLab />
  return <PowerbankSafetyLab />
}

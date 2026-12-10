'use client'

import { useState } from 'react'
import { featuredTopic } from '../../featured-topic'
import { FollowUp } from './follow-up'

const moments = [
  {
    time: '第 5 分钟',
    score: '1:0',
    label: '拜仁先得分',
    event: '比赛刚开始，帕夫洛维奇送出直传，伊藤洋辉接球后率先破门。',
    takeaway: '回看传球送出前伊藤洋辉的位置，以及他接球后面对的是哪一片空当。',
  },
  {
    time: '上半场结束',
    score: '1:3',
    label: '客队连进三球',
    event:
      '尤拉塞克先扳平比分，库比亚克随后头球反超。半场补时，尤拉塞克再进一球。',
    takeaway:
      '把领先后的三个失球连着看：客队先追平，再反超，最后在半场前扩大优势。',
  },
  {
    time: '第 49–64 分钟',
    score: '2:3 → 2:4',
    label: '第一次追分',
    event:
      '第 49 分钟，卡尔把分差追到一球。第 64 分钟，斯拉维亚通过反击找到尤拉塞克，库比亚克接传中再进一球。',
    takeaway:
      '重点看库比亚克进球前，拜仁从进攻转为回防时，客队是怎么把球送到边路的。',
  },
  {
    time: '第 76–78 分钟',
    score: '3:4 → 3:5',
    label: '最后一次追分',
    event:
      '第 76 分钟，奥利塞内切射门，把比分追成 3:4。两分钟后，拜仁在本方半场丢球，苏莱曼破门，比分定格在 3:5。',
    takeaway:
      '把这两个片段连着看。进第五球前，先找拜仁在哪里失去球权，再看苏莱曼拿球时，最近的防守球员在哪里。',
    question: 'finalConcession' as const,
  },
]

export function MatchTimeline() {
  const [selected, setSelected] = useState(0)
  const moment = moments[selected]

  return (
    <section
      className="detail-section match-timeline"
      aria-labelledby="timeline-heading"
    >
      <h2 id="timeline-heading">四个比分转折</h2>
      <p className="topic-meta">
        比分按拜仁在前排列。点一个节点，看当时发生了什么。
      </p>
      <ol className="timeline-track">
        {moments.map(({ time, score, label }, index) => (
          <li key={time}>
            <button
              type="button"
              aria-pressed={index === selected}
              aria-controls="timeline-moment"
              onClick={() => setSelected(index)}
            >
              <span className="timeline-time">{time}</span>
              <strong>{score}</strong>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="timeline-moment" id="timeline-moment">
        <div aria-live="polite">
          <h3>{moment.question ? '发生了什么' : moment.label}</h3>
          <p>{moment.event}</p>
          <p className="timeline-tip">
            <strong>回看时留意</strong> {moment.takeaway}
          </p>
        </div>
        {moment.question ? (
          <>
            <section
              className="timeline-sources"
              aria-labelledby="timeline-source-heading"
            >
              <h4 id="timeline-source-heading">看哪个来源</h4>
              <ul className="timeline-source-list">
                <li>
                  <a href={featuredTopic.highlightsUrl}>拜仁官方集锦</a>
                  <p>找奥利塞把比分追到 3:4 和苏莱曼打进第五球的两个镜头。</p>
                </li>
                <li>
                  <a href={featuredTopic.sources[1].url}>拜仁官方战报</a>
                  <p>
                    看战报的下半场部分，核对拜仁在本方半场丢球后的进球经过。
                  </p>
                </li>
              </ul>
            </section>
            <FollowUp question={moment.question} />
          </>
        ) : (
          <div className="timeline-links">
            <a href="#related-heading">找比赛集锦</a>
            <a href={featuredTopic.sources[1].url}>核对拜仁官方战报</a>
          </div>
        )}
      </div>
    </section>
  )
}

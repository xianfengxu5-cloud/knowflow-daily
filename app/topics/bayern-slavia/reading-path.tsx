'use client'

import { useState } from 'react'

export function ReadingPath() {
  const [depth, setDepth] = useState<'intro' | 'deep'>('intro')

  return (
    <section
      className="detail-section reading-section"
      aria-labelledby="reading-heading"
    >
      <h2 id="reading-heading">怎么读这场比赛</h2>
      <div className="reading-controls">
        <button
          type="button"
          aria-pressed={depth === 'intro'}
          onClick={() => setDepth('intro')}
        >
          第一次看
        </button>
        <button
          type="button"
          aria-pressed={depth === 'deep'}
          onClick={() => setDepth('deep')}
        >
          深度复盘
        </button>
      </div>
      {depth === 'intro' ? (
        <div className="reading-copy">
          <h3>为什么这场球容易引起讨论</h3>
          <p>
            拜仁开场先得分，半场却以 1:3
            落后。下半场每次追到只差一球，斯拉维亚都能再把差距拉开。这八个进球里，最值得连着看的是两次追分，以及随后拉开比分的进球。
          </p>
        </div>
      ) : (
        <div className="reading-copy">
          <h3>重点回看两次追分之后</h3>
          <p>
            把录像停在比分来到 2:3 和 3:4
            的时候，看拜仁继续进攻时还有谁留在球后、丢球后谁先回防、对手最后从哪条线路打进禁区。
          </p>
          <p>
            用同一套问题逐球看，才能判断是个人失误、协防没跟上，还是追分时的站位变化。「斯坦独造四球」来自视频标题，现有战报可以对上进球顺序，逐球归责还需要录像或有细节的复盘。
          </p>
        </div>
      )}
    </section>
  )
}

'use client'

import { useEffect, useState } from 'react'

export type Flashcard = {
  id: string
  tag: string
  question: string
  metaphor: string
  takeaway: string
  custom?: boolean
}

const BUILTIN_FLASHCARDS: readonly Flashcard[] = [
  {
    id: 'fc-token',
    tag: 'AI 入门',
    question: 'AI 嘴里老说的「Token」到底是啥？',
    metaphor:
      '就像外卖按“份”算钱，AI 读文章不是按“字”算，而是把句子切成一块块小积木（Token）。大概 1 个汉字 ≈ 1.5 个 Token，1 个英文词 ≈ 1 个 Token。',
    takeaway:
      '以后听说“百万 Token 上下文”，直接换算成“一次能吞下两本《三体》”就行。',
  },
  {
    id: 'fc-fed-rate',
    tag: '宏观财经',
    question: '美联储降息，跟我兜里的钱有啥关系？',
    metaphor:
      '利率就是“借钱的价格”。美联储降息就像全世界的银行集体打折放贷：企业借钱扩招更容易、股市容易涨，但美元存款利息会变少。',
    takeaway:
      '看新闻听到“降息预期”，第一反应就是：钱变便宜了，热钱更爱流向股市和科技股。',
  },
  {
    id: 'fc-open-source',
    tag: '科技常识',
    question: '程序员天天夸的「开源」到底图啥？',
    metaphor:
      '就像一家网红奶茶店把配方贴在门口，谁都能免费抄作业；但全街大厨也会顺手帮你改良配方，最后你成了行业标准，靠卖原料和加盟赚大钱。',
    takeaway:
      '开源不是做慈善，而是用免费换全球最聪明的开发者一起帮你打工、抢占生态标准。',
  },
  {
    id: 'fc-inflation',
    tag: '财经基础',
    question: '为什么「温和通胀 2%」反而比物价下跌好？',
    metaphor:
      '如果大家觉得明天手机和奶茶会更便宜，所有人都会忍着不买，商家卖不动就裁员降薪，经济直接冻住（通缩）。每年微微涨 2%，大家才愿意花钱和投资。',
    takeaway:
      '物价一直跌（通缩）比微微涨（温和通胀）更可怕，因为会连带拖垮工资和就业。',
  },
  {
    id: 'fc-gpu',
    tag: 'AI 算力',
    question: '为什么训练 AI 非要用游戏显卡（GPU）？',
    metaphor:
      'CPU 像 8 位顶级数学教授，擅长解一道超难的大题；GPU 像 5000 名小学生同时做加减法。AI 训练刚好是海量的简单矩阵乘法，小学生人海战术完胜！',
    takeaway:
      '英伟达市值冲上世界第一，本质上是卖给了全人类最快的“AI 小学生军团”。',
  },
  {
    id: 'fc-agent',
    tag: 'AI 前沿',
    question: '「AI 智能体（Agent）」和普通聊天机器人差在哪？',
    metaphor:
      '聊天机器人像只会动嘴出主意的军师；Agent 是长了手脚的实习生——它能自己查网页、改代码、发邮件，遇到报错还会自己修，直到把活干完。',
    takeaway: '2026 年 AI 最大的变化，就是从“陪你聊天”升级成“替你干活”。',
  },
  {
    id: 'fc-cpi',
    tag: '官方数据',
    question: '新闻里常说的「CPI」到底在测什么？',
    metaphor:
      '国家统计局会拎一个“全国居民超级菜篮子”，里面装着猪肉、房租、理发、看病、手机等几百样日常开销，每个月算一遍总价涨了还是跌了。',
    takeaway: 'CPI 就是你切身感受到的“生活成本温度计”。',
  },
  {
    id: 'fc-rag',
    tag: 'AI 原理',
    question: '为啥有的 AI 会胡说八道，KnowFlow 却能带出处？',
    metaphor:
      '普通 AI 像闭卷考试，记不清就开始编；带检索增强（RAG）的 AI 像开卷考试——先翻出真资料摆在桌上，照着原文总结，每句话都能标出页码出处。',
    takeaway: '职场用 AI 做调研，一定要选能联网查证、带原文引用的“开卷模式”。',
  },
  {
    id: 'fc-github-star',
    tag: '科技风向',
    question: 'GitHub 上的「Star 暴涨」说明了什么？',
    metaphor:
      'GitHub 是全球程序员的大广场，点 Star 就像小红书点收藏。一个新项目一周暴涨 1 万 Star，说明全球一线工程师都在偷偷拿它干活了。',
    takeaway: '看 GitHub Trending 能比大众新闻早半年发现下一个爆火的科技赛道。',
  },
  {
    id: 'fc-bond-yield',
    tag: '财经常识',
    question: '总听财经博主讲「美债收益率」，它是啥？',
    metaphor:
      '你可以把它当成“全球无风险理财的基准利息”。如果买美国国债躺赢都能拿 4.5%，那风险更高的股票和创业项目就必须赚得更多，否则资金就会抽走。',
    takeaway: '美债收益率一飙升，全球科技股和成长股通常都会跟着抖三抖。',
  },
  {
    id: 'fc-arxiv',
    tag: '学术入门',
    question: '为什么 AI 圈看最新突破都去「arXiv」而不是等期刊？',
    metaphor:
      '传统学术期刊审稿像排半年队出书，等印出来 AI 早就迭代三代了。arXiv 像科研界的“即时朋友圈”，科学家今天做完实验，今晚就把论文草稿挂上去抢首发。',
    takeaway: 'ChatGPT、DeepSeek 等改变世界的论文，全都是最先挂在 arXiv 上的。',
  },
  {
    id: 'fc-moat',
    tag: '商业思维',
    question: '商业分析里常说的「护城河」是什么意思？',
    metaphor:
      '就像你在学校门口开了家生意爆火的煎饼摊，如果隔壁明天就能抄你配方抢生意，你就没护城河；如果你签下了校内唯一摊位合同，那就是真护城河。',
    takeaway:
      '看一个 AI 新产品能不能活下来，关键看它离开大模型后还剩什么别人抄不走的东西。',
  },
  {
    id: 'fc-qe',
    tag: '宏观政策',
    question: '央行说的「量化宽松（QE / 放水）」是啥意思？',
    metaphor:
      '经济冷得像冬天，大家不敢花钱借钱时，央行就直接下场“印钱买债券”，把滚烫的现金塞进银行和市场手里，逼着大家拿去贷款、消费和投资。',
    takeaway: '听见“量化宽松”，就理解成央行打开水龙头往市场里灌水救经济。',
  },
  {
    id: 'fc-edge-ai',
    tag: '科技硬件',
    question: '手机发布会老提的「端侧 AI」和云端 AI 啥区别？',
    metaphor:
      '云端 AI 像打电话问远方的顶级教授，需要联网、还得排队；端侧 AI 是把一位精简版小助理直接装进你的手机芯片里，断网也能秒回、隐私不上传。',
    takeaway:
      '以后买手机和电脑，内存越大，本地能装下的端侧 AI 小助理就越聪明。',
  },
  {
    id: 'fc-finetune',
    tag: 'AI 训练',
    question: 'AI 圈常说的「微调（Fine-tuning）」在干嘛？',
    metaphor:
      '预训练像让 AI 读完从小学到大学的全部通识书；微调就是送它去“岗前特训班”，专门喂医学病历或法律合同，把它训练成某一行的小专家。',
    takeaway:
      '普通公司不用自己从零造大模型，拿开源模型做“微调”就能省下 99% 的钱。',
  },
  {
    id: 'fc-liquidity',
    tag: '金融入门',
    question: '股市和楼市常说的「流动性」到底是啥？',
    metaphor:
      '流动性就是“东西换成现金有多快、亏不亏”。银行卡里的钱流动性最高，一秒就能买奶茶；老家偏远地段的房子挂半年卖不掉，就是流动性差。',
    takeaway:
      '市场缺钱、大家抢着变现时，就会发生“流动性危机”，好资产也会被错杀。',
  },
  {
    id: 'fc-pe',
    tag: '投资基础',
    question: '看股票必问的「市盈率（PE）」怎么 10 秒看懂？',
    metaphor:
      '你花 100 万盘下一家奶茶店，它每年净赚 10 万，需要 10 年回本——这 10 年就是市盈率 10 倍。市盈率越高，说明大家对它未来暴涨的期待越贵。',
    takeaway: '市盈率就像“回本年数”，太高说明买贵了，太低可能生意在走下坡路。',
  },
  {
    id: 'fc-ipo',
    tag: '商业入门',
    question: '一家公司「IPO 上市」到底改变了什么？',
    metaphor:
      '上市前像私房菜馆，只有几个合伙人投钱分红；IPO 就是把餐馆拆成几百万张小门票挂到股市公开卖，普通人也能买股当小股东，老板则拿到一大笔钱扩张。',
    takeaway:
      'IPO 不是终点，上市后每个季度都得公开交成绩单（财报），接受全市场挑刺。',
  },
  {
    id: 'fc-convenience-yield',
    tag: '财经热词',
    question: '美联储常提的「便利溢价」是什么意思？',
    metaphor:
      '就像过年抢高铁票，大家宁愿少拿点利息也要把钱换成最安全、随时能掏出来花的美债——为了这份“极度安心和方便”愿意少赚的那点利息，就是便利溢价。',
    takeaway: '便利溢价下降，往往说明市场上美债太多、不再那么稀缺抢手了。',
  },
  {
    id: 'fc-compute',
    tag: '科技基础',
    question: '天天上热搜的「算力」到底是什么东西？',
    metaphor:
      '如果把 AI 比作做菜的大厨，数据是食材，算法是菜谱，那“算力”就是灶台的火力和切菜手速。火越旺（显卡越多越强），一次能端出的菜就越多越快。',
    takeaway:
      '现在各国和大厂抢芯片、建数据中心，本质上就是在抢 AI 时代的“超级厨房”。',
  },
] as const

const MASTERED_KEY = 'knowflow_mastered_flashcards_v1'
const CUSTOM_KEY = 'knowflow_custom_flashcards_v1'

export function FlashcardDeck() {
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({})
  const [mastered, setMastered] = useState<string[]>([])
  const [customCards, setCustomCards] = useState<Flashcard[]>([])
  const [orderedBuiltin, setOrderedBuiltin] =
    useState<readonly Flashcard[]>(BUILTIN_FLASHCARDS)
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState('')

  useEffect(() => {
    let masteredIds: string[] = []
    try {
      const rawM = window.localStorage.getItem(MASTERED_KEY)
      if (rawM) {
        const parsed = JSON.parse(rawM)
        if (Array.isArray(parsed)) {
          masteredIds = parsed.filter((x): x is string => typeof x === 'string')
          setMastered(masteredIds)
        }
      }
      const rawC = window.localStorage.getItem(CUSTOM_KEY)
      if (rawC) {
        const parsed = JSON.parse(rawC)
        if (Array.isArray(parsed)) {
          setCustomCards(parsed.slice(0, 20))
        }
      }
    } catch {
      // ignore storage read error
    }

    // 每次进入首页自动随机洗牌，并优先展示尚未掌握的新常识卡
    const masteredSet = new Set(masteredIds)
    const unseen = BUILTIN_FLASHCARDS.filter((c) => !masteredSet.has(c.id))
    const seen = BUILTIN_FLASHCARDS.filter((c) => masteredSet.has(c.id))
    const shuffle = <T,>(arr: T[]) => {
      const copy = [...arr]
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[copy[i], copy[j]] = [copy[j], copy[i]]
      }
      return copy
    }
    setOrderedBuiltin([...shuffle(unseen), ...shuffle(seen)])
  }, [])

  const allCards = [...customCards, ...orderedBuiltin]
  const trimmed = query.trim().toLowerCase()
  const matchedCards = trimmed
    ? allCards.filter((card) =>
        `${card.tag} ${card.question} ${card.metaphor} ${card.takeaway}`
          .toLowerCase()
          .includes(trimmed),
      )
    : allCards

  const pageSize = 4
  const totalPages = Math.max(1, Math.ceil(matchedCards.length / pageSize))
  const start = trimmed ? 0 : (page % totalPages) * pageSize
  const visibleCards = trimmed
    ? matchedCards.slice(0, 8)
    : matchedCards.slice(start, start + pageSize)

  function toggleFlip(id: string) {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  function toggleMastered(id: string) {
    setMastered((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id]
      try {
        window.localStorage.setItem(MASTERED_KEY, JSON.stringify(next))
      } catch {
        // ignore storage write error
      }
      return next
    })
  }

  async function askNewTerm(termToAsk: string) {
    const clean = termToAsk.trim()
    if (!clean || asking) return
    setAsking(true)
    setAskError('')
    try {
      const res = await fetch('/api/glossary/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term: clean }),
      })
      const data = (await res.json()) as {
        card?: Flashcard
        error?: string
      }
      if (!res.ok || !data.card) {
        throw new Error(data.error || '暂时没能生成白话卡片，请稍后再试。')
      }
      const newCard: Flashcard = { ...data.card, custom: true }
      setCustomCards((prev) => {
        const next = [newCard, ...prev].slice(0, 20)
        try {
          window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(next))
        } catch {
          // ignore
        }
        return next
      })
      setFlippedIds((prev) => ({ ...prev, [newCard.id]: true }))
      setQuery('')
      setPage(0)
    } catch (err) {
      setAskError(
        err instanceof Error ? err.message : '暂时没能查到这个词，请重试。',
      )
    } finally {
      setAsking(false)
    }
  }

  return (
    <section
      className="flashcard-section"
      id="glossary"
      aria-labelledby="flashcard-heading"
    >
      <div className="flashcard-head">
        <div>
          <span className="flashcard-eyebrow">
            🃏 零基础趣味入门 · 随身白话词典（内置 {BUILTIN_FLASHCARDS.length}{' '}
            词 + 随时查生词）
          </span>
          <h2 id="flashcard-heading">
            看新闻遇到晦涩词？翻张卡或搜一下 30 秒秒懂
          </h2>
        </div>
        <div className="flashcard-actions">
          <span className="flashcard-progress">
            已掌握 {mastered.length} / {allCards.length} 个常识
          </span>
          {!trimmed && (
            <button
              type="button"
              className="flashcard-shuffle-btn"
              onClick={() => {
                setPage((prev) => (prev + 1) % totalPages)
                setFlippedIds({})
              }}
            >
              🎲 换一批
            </button>
          )}
        </div>
      </div>

      <form
        className="flashcard-search-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (trimmed && matchedCards.length === 0) {
            void askNewTerm(query)
          }
        }}
      >
        <input
          id="glossary-search-input"
          name="glossaryTerm"
          className="flashcard-search-input"
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setAskError('')
          }}
          placeholder="输入新闻里看不懂的词（如：微调、降息、便利溢价、Token）…"
          aria-label="搜索或现查白话名词解释"
        />
        {trimmed && (
          <button
            type="button"
            className="flashcard-ai-btn"
            disabled={asking}
            onClick={() => void askNewTerm(query)}
          >
            {asking
              ? '正在用大白话拆解…'
              : `✨ 30秒现做「${query.trim().slice(0, 10)}」白话卡`}
          </button>
        )}
      </form>

      {askError && <p className="flashcard-error">{askError}</p>}

      {visibleCards.length > 0 ? (
        <div className="flashcard-grid">
          {visibleCards.map((card) => {
            const isFlipped = Boolean(flippedIds[card.id])
            const isMastered = mastered.includes(card.id)
            return (
              <div
                key={card.id}
                className="flashcard-item"
                data-flipped={isFlipped || undefined}
                data-mastered={isMastered || undefined}
              >
                {!isFlipped ? (
                  <button
                    type="button"
                    className="flashcard-face flashcard-front"
                    onClick={() => toggleFlip(card.id)}
                  >
                    <div className="flashcard-top-row">
                      <span className="flashcard-tag">
                        {card.custom ? `✨ ${card.tag}` : card.tag}
                      </span>
                      {isMastered && (
                        <span className="flashcard-done-pill">✓ 已懂</span>
                      )}
                    </div>
                    <h3>{card.question}</h3>
                    <span className="flashcard-hint">
                      点击翻牌看大白话比喻 ↻
                    </span>
                  </button>
                ) : (
                  <div className="flashcard-face flashcard-back">
                    <div className="flashcard-top-row">
                      <span className="flashcard-tag">
                        {card.tag} · 秒懂比喻
                      </span>
                      <button
                        type="button"
                        className="flashcard-flip-back"
                        onClick={() => toggleFlip(card.id)}
                      >
                        翻回正面 ↻
                      </button>
                    </div>
                    <p className="flashcard-metaphor">{card.metaphor}</p>
                    <p className="flashcard-takeaway">💡 {card.takeaway}</p>
                    <button
                      type="button"
                      className="flashcard-master-btn"
                      aria-pressed={isMastered}
                      onClick={() => toggleMastered(card.id)}
                    >
                      {isMastered
                        ? '✅ 已收入脑中（点击取消）'
                        : '✨ 我懂了，打卡记住'}
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="flashcard-empty">
          <p>
            内置词典里暂时还没收录「<strong>{query.trim()}</strong>
            」——点击上方按钮，AI 立刻用生活比喻给你现做一张白话翻翻卡！
          </p>
        </div>
      )}
    </section>
  )
}

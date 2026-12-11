import Link from 'next/link'
import { classifyTopicDomain } from '../lib/discovery/categories'
import { douyinSnapshot, douyinTopics } from '../lib/discovery/douyin-snapshot'
import {
  juejinAiBoardUrl,
  qbitaiBoardUrl,
  readAiFrontierBoard,
  readBilibiliBoard,
  readIthomeBoard,
} from '../lib/discovery/external-boards'
import { readBaiduBoardSnapshot } from '../lib/supabase/baidu-topics'
import { listDiscoveredTopics } from '../lib/supabase/discovered-topics'
import { saveExternalBoardTopics } from '../lib/supabase/external-topics'
import { readTopicPreviews } from '../lib/supabase/knowledge-cards'
import { BoardTabs } from './board-tabs'
import { featuredTopic } from './featured-topic'
import { HomeExplorer } from './home-explorer'
import { SpeechPlayer } from './speech-player'
import { TrendList } from './trend-list'
import { TrendingBoard } from './trending-board'
import { FrontpageCoverArt, LabMiniChart } from './visual-covers'

async function CategoryPage({ category }: { category: '体育' | '科技' }) {
  const discovered = await listDiscoveredTopics().catch(() => null)
  const stories = discovered?.filter(
    ({ candidate }) => candidate.category === category,
  )

  return (
    <main className="shell home">
      <Link className="back-link" href="/#featured-stories">
        返回精选解读
      </Link>
      <h1>{category}解读</h1>
      <div className="home-edition">
        {category === '体育' && (
          <article className="home-story">
            <h2>
              <Link href={featuredTopic.path}>{featuredTopic.title}</Link>
            </h2>
            <p>{featuredTopic.summary}</p>
          </article>
        )}
        {stories?.map(({ id, candidate }) => (
          <article className="home-story" key={id}>
            <h2>
              <Link href={`/topics/${id}`}>{candidate.title}</Link>
            </h2>
            <p>{candidate.summary}</p>
          </article>
        ))}
        {discovered === null && (
          <p className="home-status">部分热点暂时加载失败，请刷新重试。</p>
        )}
        {category === '科技' && stories?.length === 0 && (
          <p className="home-status">这个分类暂时没有精选内容。</p>
        )}
      </div>
    </main>
  )
}

const editionDateInBeijing = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

function formatYesterdayEdition() {
  return editionDateInBeijing.format(new Date(Date.now() - 24 * 60 * 60_000))
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>
}) {
  const { category } = await searchParams
  if (category === 'sports' || category === 'tech') {
    return <CategoryPage category={category === 'sports' ? '体育' : '科技'} />
  }
  const [baiduBoard, douyinPreviews, aiBoard, bilibiliBoard, ithomeBoard] =
    await Promise.all([
      readBaiduBoardSnapshot().catch(() => undefined),
      readTopicPreviews(douyinTopics.map(({ topicId }) => topicId)).catch(
        () => null,
      ),
      readAiFrontierBoard(),
      readBilibiliBoard(),
      readIthomeBoard(),
    ])
  const externalItems = [
    ...aiBoard.items,
    ...bilibiliBoard.items,
    ...ithomeBoard.items,
  ]
  const [externalPreviews] = await Promise.all([
    externalItems.length > 0
      ? readTopicPreviews(externalItems.map(({ topicId }) => topicId)).catch(
          () => null,
        )
      : Promise.resolve(null),
    externalItems.length > 0
      ? saveExternalBoardTopics(externalItems).catch(() => undefined)
      : Promise.resolve(undefined),
  ])
  const aiTrends = aiBoard.items.map((item) => {
    const preview = externalPreviews?.get(item.topicId)
    return {
      ...item,
      summary: preview?.summary ?? item.summary,
      sourceCount: preview?.sourceCount,
    }
  })
  const bilibiliTrends = bilibiliBoard.items.map((item) => {
    const preview = externalPreviews?.get(item.topicId)
    return {
      ...item,
      summary: preview?.summary ?? item.summary,
      sourceCount: preview?.sourceCount,
    }
  })
  const ithomeTrends = ithomeBoard.items.map((item) => {
    const preview = externalPreviews?.get(item.topicId)
    return {
      ...item,
      summary: preview?.summary ?? item.summary,
      sourceCount: preview?.sourceCount,
    }
  })
  const douyinReady = douyinPreviews?.size === douyinTopics.length
  const douyinTrends = douyinTopics.map((topic) => ({
    ...topic,
    ...douyinPreviews?.get(topic.topicId),
  }))

  const editionDate = formatYesterdayEdition()

  // 全自动头版选题：不写死示例，每天按「信源核对数 + 剔除泛娱乐八卦 + 跨平台互补」自动挑出 3 篇
  const aiSorted = [...aiTrends].sort(
    (a, b) => (b.sourceCount ?? 0) - (a.sourceCount ?? 0) || a.rank - b.rank,
  )
  const baiduSubstantive = (baiduBoard?.trends ?? [])
    .map((trend) => ({
      ...trend,
      domain: classifyTopicDomain(trend.title, trend.summary),
    }))
    .filter((trend) => trend.domain !== '文娱生活')
    .sort(
      (a, b) => (b.sourceCount ?? 0) - (a.sourceCount ?? 0) || a.rank - b.rank,
    )

  const leadItem = aiSorted[0] ?? baiduSubstantive[0]
  const pickedIds = new Set(leadItem ? [leadItem.topicId] : [])

  const leadStory = leadItem
    ? {
        topicId: leadItem.topicId,
        badge: aiSorted[0]
          ? `头版头条 · ${aiSorted[0].platform === 'qbitai' ? '量子位 AI' : '掘金 AI'}`
          : '头版头条 · 百度热搜',
        title: leadItem.title,
        summary:
          leadItem.summary ??
          '围绕核心问题梳理来龙去脉、背景概念与多源原文核对。',
        sourceCount: leadItem.sourceCount,
      }
    : null

  const baiduPick = baiduSubstantive.find((t) => !pickedIds.has(t.topicId))
  if (baiduPick) pickedIds.add(baiduPick.topicId)

  const secondAiPick =
    aiSorted.find(
      (t) =>
        !pickedIds.has(t.topicId) &&
        (!aiSorted[0] || t.platform !== aiSorted[0].platform),
    ) ?? aiSorted.find((t) => !pickedIds.has(t.topicId))
  if (secondAiPick) pickedIds.add(secondAiPick.topicId)

  const sideStories = [
    ...(baiduPick
      ? [
          {
            topicId: baiduPick.topicId,
            badge: `今日焦点 · ${baiduPick.domain}`,
            title: baiduPick.title,
            summary:
              baiduPick.summary ?? '点击查看完整事件来龙去脉与原文核对。',
            sourceCount: baiduPick.sourceCount,
          },
        ]
      : []),
    ...(secondAiPick
      ? [
          {
            topicId: secondAiPick.topicId,
            badge: `AI 精选 · ${secondAiPick.platform === 'qbitai' ? '量子位' : '掘金'}`,
            title: secondAiPick.title,
            summary:
              secondAiPick.summary ??
              '围绕核心问题讲清最新 AI 进展与背后的关键机制。',
            sourceCount: secondAiPick.sourceCount,
          },
        ]
      : []),
  ]

  const boardTabs = [
    {
      id: 'ai-frontier' as const,
      label: 'AI 前沿',
      count: aiTrends.length,
      panel: (
        <section
          className="trending-board trending-board-ai"
          id="ai-frontier"
          aria-labelledby="ai-frontier-heading"
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2 id="ai-frontier-heading">AI 前沿</h2>
              <p className="trending-status">
                聚合 量子位 + 掘金 AI 热门 · 每日一期提前核对解读
              </p>
            </div>
            <div className="trending-source-group">
              <a
                className="trending-source"
                href={qbitaiBoardUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                量子位 ↗
              </a>
              <a
                className="trending-source"
                href={juejinAiBoardUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                掘金 AI ↗
              </a>
            </div>
          </div>
          {aiTrends.length > 0 ? (
            <TrendList trends={aiTrends} linkLabel="阅读 AI 解读" />
          ) : (
            <p className="home-status">
              暂时无法读取 AI 前沿热讯，请稍后刷新重试。
            </p>
          )}
        </section>
      ),
    },
    {
      id: 'baidu' as const,
      label: '百度热搜',
      count: baiduBoard?.trends.length ?? 0,
      panel: <TrendingBoard initialBoard={baiduBoard} />,
    },
    {
      id: 'douyin' as const,
      label: '抖音热榜',
      count: douyinReady ? douyinTrends.length : 0,
      panel: (
        <section
          className="trending-board"
          id="douyin"
          aria-labelledby="douyin-heading"
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2 id="douyin-heading">抖音热榜（归档快照）</h2>
              <p className="trending-status">
                12 月 9 日 22:05 归档专题 · 10 篇完整核对（日更接入规划中）
              </p>
            </div>
            <a className="trending-source" href={douyinSnapshot.source}>
              查看快照来源 ↗
            </a>
          </div>
          {douyinReady ? (
            <TrendList trends={douyinTrends} linkLabel="阅读解读" />
          ) : (
            <p className="home-status">
              {douyinPreviews
                ? '本期解读整理完成后会在这里发布。'
                : '暂时无法读取本期解读，请稍后再打开。'}
            </p>
          )}
        </section>
      ),
    },
    {
      id: 'bilibili' as const,
      label: 'B站热门',
      count: bilibiliTrends.length,
      panel: (
        <section
          className="trending-board"
          id="bilibili"
          aria-labelledby="bilibili-heading"
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2 id="bilibili-heading">B站热门</h2>
              <p className="trending-status">
                站内直接观看原视频与简介 · 精选年轻人正在看的热门视频
              </p>
            </div>
            <a
              className="trending-source"
              href={bilibiliBoard.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              B站原榜 ↗
            </a>
          </div>
          {bilibiliTrends.length > 0 ? (
            <TrendList trends={bilibiliTrends} linkLabel="站内观看原片" />
          ) : (
            <p className="home-status">
              暂时无法读取 B站全站热门，请稍后刷新重试。
            </p>
          )}
        </section>
      ),
    },
    {
      id: 'ithome' as const,
      label: '科技快讯',
      count: ithomeTrends.length,
      panel: (
        <section
          className="trending-board"
          id="ithome"
          aria-labelledby="ithome-heading"
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2 id="ithome-heading">科技快讯</h2>
              <p className="trending-status">
                来自 IT之家 · 聚焦 AI、数码、芯片、互联网与行业动态
              </p>
            </div>
            <a
              className="trending-source"
              href={ithomeBoard.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              IT之家官网 ↗
            </a>
          </div>
          {ithomeTrends.length > 0 ? (
            <TrendList trends={ithomeTrends} linkLabel="阅读站内解读" />
          ) : (
            <p className="home-status">
              暂时无法读取 IT之家科技快讯，请稍后刷新重试。
            </p>
          )}
        </section>
      ),
    },
  ]

  return (
    <main className="shell home">
      <div className="home-intro">
        <div className="home-edition-row">
          <p className="home-edition-badge">
            每日早八更新 · {editionDate} 热点期号
          </p>
          <Link className="home-archive-link" href="/archive">
            📅 翻阅往期日刊 →
          </Link>
        </div>
        <h1>昨日热点日刊</h1>
        <p className="home-tagline">
          让信息飞一天，只给你沉淀核对过、有背景知识的昨日重要热点。
        </p>
      </div>
      <HomeExplorer>
        {leadStory && (
          <section
            className="frontpage"
            id="featured-stories"
            aria-labelledby="frontpage-heading"
          >
            <div className="frontpage-header">
              <div>
                <h2 id="frontpage-heading">本期头版 · 必读 3 件事</h2>
                <span className="frontpage-hint">3 分钟抓住昨日重点</span>
              </div>
              <SpeechPlayer
                label="听今日头版晨报"
                text={[
                  `欢迎收听 KnowFlow 昨日热点日刊，${editionDate} 期。今天最值得读懂的三件事。`,
                  `第一件：${leadStory.title}。${leadStory.summary}`,
                  ...sideStories.map(
                    (story, idx) =>
                      `第${idx === 0 ? '二' : '三'}件：${story.title}。${story.summary}`,
                  ),
                ].join(' ')}
              />
            </div>
            <div className="frontpage-grid">
              <Link
                className="frontpage-lead"
                href={`/topics/${leadStory.topicId}`}
                prefetch={false}
              >
                <div className="frontpage-lead-meta">
                  <span className="frontpage-lead-badge">
                    {leadStory.badge}
                  </span>
                  {leadStory.sourceCount ? (
                    <span className="frontpage-lead-sources">
                      已核对 {leadStory.sourceCount} 篇报道
                    </span>
                  ) : null}
                </div>
                <h3 className="frontpage-lead-title">{leadStory.title}</h3>
                <p className="frontpage-lead-summary">{leadStory.summary}</p>
                <FrontpageCoverArt />
                <span className="frontpage-lead-cta">阅读完整深度解读 →</span>
              </Link>
              <div className="frontpage-side-stack">
                {sideStories.map((story) => (
                  <Link
                    key={story.topicId}
                    className="frontpage-side"
                    href={`/topics/${story.topicId}`}
                    prefetch={false}
                  >
                    <div className="frontpage-side-meta">
                      <span className="frontpage-side-badge">
                        {story.badge}
                      </span>
                      {story.sourceCount ? (
                        <span className="trend-card-sources">
                          已核对 {story.sourceCount} 篇报道
                        </span>
                      ) : null}
                    </div>
                    <h3 className="frontpage-side-title">{story.title}</h3>
                    <p className="frontpage-side-summary">{story.summary}</p>
                    <span className="trend-card-cta">阅读深度解读 →</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
        <section
          className="labs-strip"
          id="interactive-labs"
          aria-labelledby="labs-strip-heading"
        >
          <div className="frontpage-header">
            <h2 id="labs-strip-heading">🧪 互动知识实验室 · 亲手试一试</h2>
            <span className="frontpage-hint">调参数、看结果，不只是看新闻</span>
          </div>
          <div className="labs-strip-grid">
            <Link
              className="lab-spot-card"
              href="/topics/baidu-9b8fa1ba8738c830d42a"
              prefetch={false}
            >
              <LabMiniChart kind="phone-cost" />
              <span className="lab-spot-tag">商业成本模拟</span>
              <h3>内存涨价 4 倍，手机厂商为什么喊亏？</h3>
              <p>拖动内存成本倍率与国补滑块，看懂涨价的钱流向了谁。</p>
              <span className="trend-card-cta">打开模拟器 →</span>
            </Link>
            <Link
              className="lab-spot-card"
              href="/topics/baidu-0c310bb4812226415085"
              prefetch={false}
            >
              <LabMiniChart kind="powerbank-safety" />
              <span className="lab-spot-tag">航空安全检测</span>
              <h3>3 秒算清你的充电宝能不能上飞机</h3>
              <p>调容量与 3C 标识，秒懂民航 100 Wh 额定能量红线。</p>
              <span className="trend-card-cta">打开检测器 →</span>
            </Link>
            <Link
              className="lab-spot-card"
              href="/topics/douyin-2026-12-09-5"
              prefetch={false}
            >
              <LabMiniChart kind="ucl-points" />
              <span className="lab-spot-tag">体育规则推演</span>
              <h3>如果你是拜仁主教练，还能拿多少分？</h3>
              <p>点选后两轮胜平负，亲手推演欧冠 16 分直通参考线。</p>
              <span className="trend-card-cta">打开推演器 →</span>
            </Link>
          </div>
        </section>
        <BoardTabs tabs={boardTabs} />
      </HomeExplorer>
      {process.env.NODE_ENV === 'development' && (
        <footer className="home-footer">
          <Link href="/discover" prefetch={false}>
            AI 推荐候选热点
          </Link>
        </footer>
      )}
    </main>
  )
}

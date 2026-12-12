import Link from 'next/link'

export const revalidate = 300

import {
  needsChineseTranslation,
  type SignalTranslation,
  translateSignalBatch,
} from '../lib/deepseek/translate-signals'
import {
  type GlobalSignalItem,
  readAllGlobalSignalModules,
  readGithubHotModule,
} from '../lib/discovery/global-signals'
import {
  SIGNAL_MODULES,
  type SignalModuleId,
} from '../lib/discovery/signal-modules'
import {
  buildPublishedItem,
  type PublishedSignalItem,
  readPublishedDailyEdition,
} from '../lib/supabase/daily-edition'
import { listDiscoveredTopics } from '../lib/supabase/discovered-topics'
import {
  readSavedExternalTranslations,
  saveExternalBoardTopics,
} from '../lib/supabase/external-topics'
import { readTopicPreviews } from '../lib/supabase/knowledge-cards'
import { ArticleHeroImage } from './article-hero-image'
import { BoardTabs } from './board-tabs'
import { featuredTopic } from './featured-topic'
import { FlashcardDeck } from './flashcard-deck'
import { HomeExplorer } from './home-explorer'
import { SignalBoard } from './signal-board'
import { SpeechPlayer } from './speech-player'
import { FrontpageCoverArt, LabMiniChart } from './visual-covers'

async function CategoryPage({ category }: { category: '体育' | '科技' }) {
  const discovered = await listDiscoveredTopics().catch(() => null)
  const stories = discovered?.filter(
    ({ candidate }) => candidate.category === category,
  )

  return (
    <main className="shell home">
      <Link className="back-link" href="/#boards">
        返回首页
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
          <p className="home-status">部分内容暂时加载失败，请刷新重试。</p>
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

function formatTodayEdition(iso?: string) {
  const date = iso ? new Date(iso) : new Date()
  return editionDateInBeijing.format(
    Number.isNaN(date.getTime()) ? new Date() : date,
  )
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

  // 优先直接读取 Supabase 已全量预热发布的「昨日一手日刊」，实现整期秒开、零现场等待
  const published = await readPublishedDailyEdition()

  let editionDate = published?.publishedAt
    ? formatTodayEdition(published.publishedAt)
    : formatTodayEdition()
  let rawModules: Record<SignalModuleId, PublishedSignalItem[]>

  if (
    published &&
    Array.isArray(published.modules['hot-focus']) &&
    published.modules['hot-focus'].length > 0
  ) {
    rawModules = { ...published.modules }
    if (!Array.isArray(rawModules['github-hot']) || rawModules['github-hot'].length === 0) {
      const ghLive = await readGithubHotModule().catch(() => null)
      if (ghLive && ghLive.items.length > 0) {
        const ghIds = ghLive.items.map((x) => x.topicId)
        const savedGhTr = await readSavedExternalTranslations(ghIds).catch(
          () => new Map<string, SignalTranslation>(),
        )
        const missingGh = ghLive.items.filter(
          (item) =>
            !savedGhTr.has(item.topicId) &&
            needsChineseTranslation(item.title, item.summary ?? ''),
        )
        const freshGhTr =
          missingGh.length > 0
            ? await translateSignalBatch(missingGh).catch(
                () => new Map<string, SignalTranslation>(),
              )
            : new Map<string, SignalTranslation>()
        const allGhTr = new Map<string, SignalTranslation>([
          ...savedGhTr,
          ...freshGhTr,
        ])
        await saveExternalBoardTopics(ghLive.items, allGhTr).catch(
          () => undefined,
        )
        rawModules['github-hot'] = ghLive.items.map((item) =>
          buildPublishedItem(item, allGhTr.get(item.topicId)),
        )
      } else {
        rawModules['github-hot'] = []
      }
    }
  } else {
    const liveModules = await readAllGlobalSignalModules()
    const allLive: GlobalSignalItem[] = [
      ...liveModules['hot-focus'].items,
      ...liveModules['tech-product'].items,
      ...liveModules['github-hot'].items,
      ...liveModules['official-finance'].items,
      ...liveModules['fun-commonsense'].items,
    ]
    const allIds = allLive.map(({ topicId }) => topicId)
    const savedTranslations =
      allIds.length > 0
        ? await readSavedExternalTranslations(allIds).catch(
            () => new Map<string, SignalTranslation>(),
          )
        : new Map<string, SignalTranslation>()

    const missingToTranslate = allLive.filter(
      (item) =>
        item.region === 'global' &&
        !savedTranslations.has(item.topicId) &&
        needsChineseTranslation(item.title, item.summary ?? ''),
    )
    const freshTranslations =
      missingToTranslate.length > 0
        ? await translateSignalBatch(missingToTranslate)
        : new Map<string, SignalTranslation>()
    const allTranslations = new Map<string, SignalTranslation>([
      ...savedTranslations,
      ...freshTranslations,
    ])
    if (allLive.length > 0) {
      await saveExternalBoardTopics(allLive, allTranslations).catch(
        () => undefined,
      )
    }

    editionDate = formatTodayEdition()
    rawModules = {
      'hot-focus': liveModules['hot-focus'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'tech-product': liveModules['tech-product'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'github-hot': liveModules['github-hot'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'ai-research': [],
      'official-finance': liveModules['official-finance'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'trend-deepdive': [],
      'fun-commonsense': liveModules['fun-commonsense'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
    }
  }

  const allTopicIds = [
    ...(rawModules['hot-focus'] ?? []),
    ...(rawModules['tech-product'] ?? []),
    ...(rawModules['github-hot'] ?? []),
    ...(rawModules['official-finance'] ?? []),
    ...(rawModules['fun-commonsense'] ?? []),
  ].map(({ topicId }) => topicId)

  const previews =
    allTopicIds.length > 0
      ? await readTopicPreviews(allTopicIds).catch(() => null)
      : null

  const defaultEditionYmd = (
    published?.publishedAt ?? new Date().toISOString()
  ).slice(0, 10)

  const enrich = (items: PublishedSignalItem[]) =>
    items.map((item) => {
      const preview = previews?.get(item.topicId)
      return {
        ...item,
        publishedAt: item.publishedAt ?? defaultEditionYmd,
        summary: preview?.summary ?? item.summary,
        sourceCount: preview?.sourceCount,
      }
    })

  const hotItems = enrich(rawModules['hot-focus'] ?? [])
  const techItems = enrich(rawModules['tech-product'] ?? [])
  const githubItems = enrich(rawModules['github-hot'] ?? [])
  const financeItems = enrich(rawModules['official-finance'] ?? [])
  const funItems = enrich(rawModules['fun-commonsense'] ?? [])

  const itemsByModule: Record<SignalModuleId, ReturnType<typeof enrich>> = {
    'hot-focus': hotItems,
    'tech-product': techItems,
    'github-hot': githubItems,
    'ai-research': [],
    'official-finance': financeItems,
    'trend-deepdive': [],
    'fun-commonsense': funItems,
  }

  const totalCount =
    hotItems.length +
    techItems.length +
    githubItems.length +
    financeItems.length +
    funItems.length

  // 1+2 全自动头版：优先从「今日热议」挑选带实拍图、高关注度的正经大事
  const nicheOrClickbaitRe =
    /llama\.cpp|tok\/s|rtx\s*\d+|200k|cuda|benchmark|strata|实测只快|快\s*\d+\s*倍|quantiz|fp8|bf16/i
  const pickFrontpage = (
    list: ReturnType<typeof enrich>,
    excludeId?: string,
  ) => {
    const clean = list.filter(
      (item) =>
        item.topicId !== excludeId &&
        !nicheOrClickbaitRe.test(`${item.title} ${item.summary ?? ''}`),
    )
    const pool = clean.length > 0 ? clean : list
    return [...pool].sort((a, b) => {
      const bonusA =
        (a.imageUrl ? 40 : 0) +
        (a.sourceCount ? Math.min(a.sourceCount, 8) * 8 : 0) +
        (a.sourceName === '澎湃新闻' || a.sourceName === '今日头条热榜'
          ? 20
          : 0)
      const bonusB =
        (b.imageUrl ? 40 : 0) +
        (b.sourceCount ? Math.min(b.sourceCount, 8) * 8 : 0) +
        (b.sourceName === '澎湃新闻' || b.sourceName === '今日头条热榜'
          ? 20
          : 0)
      return bonusB - bonusA || a.rank - b.rank
    })[0]
  }

  const leadItem =
    pickFrontpage(hotItems) ??
    pickFrontpage(financeItems) ??
    pickFrontpage(techItems)
  const sideA =
    pickFrontpage(hotItems, leadItem?.topicId) ?? pickFrontpage(financeItems)
  const sideB =
    pickFrontpage(techItems, leadItem?.topicId) ?? pickFrontpage(funItems)

  const leadStory = leadItem
    ? {
        topicId: leadItem.topicId,
        badge: `头版头条 · ${leadItem.sourceName}`,
        sourceName: leadItem.sourceName,
        title: leadItem.title,
        imageUrl: leadItem.imageUrl,
        summary:
          leadItem.summary ??
          '来自顶级一手信源的前沿信号，点开即可直接阅读 AI 中文深度拆解。',
        sourceCount: leadItem.sourceCount,
      }
    : null

  const sideStories = [sideA, sideB]
    .filter((item): item is NonNullable<typeof item> =>
      Boolean(item && item.topicId !== leadItem?.topicId),
    )
    .map((item) => ({
      topicId: item.topicId,
      badge: `风向精选 · ${item.sourceName}`,
      sourceName: item.sourceName,
      title: item.title,
      imageUrl: item.imageUrl,
      summary: item.summary ?? '点开即读通俗中文拆解、背景机制与一手原件核对。',
      sourceCount: item.sourceCount,
    }))

  const moduleDomainMap = {
    'hot-focus': '官方·财经数据',
    'tech-product': '科技·产品风向',
    'github-hot': '科技·产品风向',
    'ai-research': 'AI·学术一手',
    'official-finance': '官方·财经数据',
    'trend-deepdive': '趋势·深挖工具',
    'fun-commonsense': '趣味通识',
  } as const

  const boardTabs = SIGNAL_MODULES.map((mod) => {
    const list = itemsByModule[mod.id]
    return {
      id: mod.id,
      icon: mod.icon,
      label: mod.label,
      count: list.length,
      panel: (
        <section
          className={`trending-board trending-board-${mod.id}`}
          id={mod.id}
          aria-labelledby={`${mod.id}-heading`}
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2 id={`${mod.id}-heading`}>
                {mod.icon} {mod.label}
              </h2>
              <p className="trending-status">{mod.description}</p>
            </div>
          </div>

          <SignalBoard
            items={list}
            domain={moduleDomainMap[mod.id]}
            cnSourcesLabel={mod.cnSourcesLabel}
            globalSourcesLabel={mod.globalSourcesLabel}
            allFilterLabel={mod.id === 'github-hot' ? '全部开源' : '全部'}
            cnFilterLabel={
              mod.id === 'github-hot' ? '🚀 近期暴涨新星' : '🇨🇳 国内'
            }
            globalFilterLabel={
              mod.id === 'github-hot' ? '🏆 当红最火项目' : '🌍 国际/海外'
            }
          />
        </section>
      ),
    }
  })

  const briefingSpeechText = [
    `欢迎收听轻知 KnowFlow 早八日刊，${editionDate}期。`,
    leadStory ? `本期头版头条来自${leadStory.badge}：${leadStory.title}。` : '',
    ...sideStories.map(
      (story, idx) => `焦点第 ${idx + 2} 条，${story.badge}：${story.title}。`,
    ),
    `本期五大板块共 ${totalCount} 篇精选已全部就绪，点击任意条目即可轻松看懂。`,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <main className="shell home">
      <div className="home-intro">
        <div className="home-edition-row">
          <p className="home-edition-badge">
            每日早八更新 · {editionDate} 期 · 本期精选 {totalCount} 篇
          </p>
        </div>
        <h1>硬核世界，轻松看懂</h1>
        <p className="home-lead">
          把全球前沿科技、宏观数据与科学冷知识，变成每天早八 2
          分钟就能读懂、听懂、玩懂的趣味日刊。
        </p>
        <div className="home-audio-row">
          <SpeechPlayer
            label="1 分钟听本期头版速览"
            text={briefingSpeechText}
          />
          <span className="home-audio-hint">
            支持真人音色/语调/语速自由切换
          </span>
        </div>
      </div>

      <HomeExplorer>
        {leadStory && (
          <section className="frontpage" aria-labelledby="frontpage-heading">
            <div className="frontpage-head">
              <h2 id="frontpage-heading">🔥 今日头版 · 3 条必看大事</h2>
              <p>
                全网高热国际政经与国内焦点，自动剔除娱乐八卦，2 分钟理性看透
              </p>
            </div>
            <div className="frontpage-grid">
              <Link
                className="frontpage-lead"
                href={`/topics/${leadStory.topicId}`}
                prefetch={false}
              >
                <div className="frontpage-lead-top">
                  <span className="frontpage-badge">{leadStory.badge}</span>
                  <span className="frontpage-source-pill">
                    {leadStory.sourceCount
                      ? `已核对 ${leadStory.sourceCount} 篇信源`
                      : '昨日一手精选'}
                  </span>
                </div>
                {leadStory.imageUrl ? (
                  <ArticleHeroImage
                    src={leadStory.imageUrl}
                    alt={leadStory.title}
                    sourceName={leadStory.sourceName}
                    variant="frontpage"
                  />
                ) : (
                  <FrontpageCoverArt />
                )}
                <h3>{leadStory.title}</h3>
                <p>{leadStory.summary}</p>
                <span className="frontpage-cta">直接阅读中文深度拆解 →</span>
              </Link>

              <div className="frontpage-side">
                {sideStories.map((story) => (
                  <Link
                    key={story.topicId}
                    className="frontpage-side-card"
                    href={`/topics/${story.topicId}`}
                    prefetch={false}
                  >
                    <div className="frontpage-side-top">
                      <span className="frontpage-side-badge">
                        {story.badge}
                      </span>
                      {story.sourceCount ? (
                        <span className="frontpage-side-sources">
                          已核对 {story.sourceCount} 篇
                        </span>
                      ) : null}
                    </div>
                    {story.imageUrl && (
                      <ArticleHeroImage
                        src={story.imageUrl}
                        alt={story.title}
                        sourceName={story.sourceName}
                        variant="frontpage"
                      />
                    )}
                    <h3>{story.title}</h3>
                    <p>{story.summary}</p>
                    <span className="frontpage-side-cta">秒开中文拆解 →</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <BoardTabs tabs={boardTabs} />

        <FlashcardDeck />

        <section className="labs-strip" aria-labelledby="labs-strip-heading">
          <div className="labs-strip-head">
            <div>
              <span className="labs-strip-eyebrow">
                KnowFlow 趣味互动实验室
              </span>
              <h2 id="labs-strip-heading">不止阅读，亲手调参数看懂运行机制</h2>
            </div>
            <Link className="labs-strip-more" href="/labs">
              进入全部 7 个互动实验室 →
            </Link>
          </div>
          <div className="labs-strip-grid">
            <Link className="lab-spot-card" href="/labs#token-lab">
              <div
                className="lab-spot-emoji-banner lab-banner-ai"
                aria-hidden="true"
              >
                <span>🤖</span>
                <strong>Token 积木切分</strong>
              </div>
              <span className="lab-spot-tag">AI 零基础 · 互动体验</span>
              <h3>AI 眼里你的一句话长啥样？</h3>
              <p>
                随便打一句话，实时看大模型如何把它切成彩色 Token
                积木、算出调用花了几分钱。
              </p>
              <span className="lab-spot-cta">去玩 Token 透视镜 →</span>
            </Link>

            <Link className="lab-spot-card" href="/labs#compound-lab">
              <div
                className="lab-spot-emoji-banner lab-banner-finance"
                aria-hidden="true"
              >
                <span>💰</span>
                <strong>复利 vs 通胀推演</strong>
              </div>
              <span className="lab-spot-tag">财经通识 · 钱包模拟器</span>
              <h3>每月存钱，10 年后差出多少？</h3>
              <p>
                拖动每月存钱数与通胀率，亲眼看懂钱放活期怎么悄悄缩水、复利如何滚雪球。
              </p>
              <span className="lab-spot-cta">去算我的钱包 →</span>
            </Link>

            <Link className="lab-spot-card" href="/labs#phone-cost-lab">
              <LabMiniChart kind="phone-cost" />
              <span className="lab-spot-tag">商业机制 · 成本模拟器</span>
              <h3>内存涨价，手机终端会贵多少？</h3>
              <p>
                亲手拖动内存涨幅与配置滑块，看懂 AI 算力需求如何传导到消费电子
                BOM 成本。
              </p>
              <span className="lab-spot-cta">去推演成本 →</span>
            </Link>
          </div>
        </section>
      </HomeExplorer>
      <footer className="home-subtle-footer">
        <span>轻知 KnowFlow · 每日早八全自动更新</span>
        <nav aria-label="扩展入口">
          <Link href="/archive">📅 往期日刊归档</Link>
          {' · '}
          <Link href="/explore">🕸️ 新闻知识图谱</Link>
        </nav>
      </footer>
    </main>
  )
}

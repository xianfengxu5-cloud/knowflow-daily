import Link from 'next/link'
import { douyinSnapshot, douyinTopics } from '../lib/discovery/douyin-snapshot'
import { readBaiduBoardSnapshot } from '../lib/supabase/baidu-topics'
import { listDiscoveredTopics } from '../lib/supabase/discovered-topics'
import { readBriefedTopicIds } from '../lib/supabase/knowledge-cards'
import { featuredTopic } from './featured-topic'
import { TrendList } from './trend-list'
import { TrendingBoard } from './trending-board'

const featured = [
  {
    topic: douyinTopics[4],
    title: '拜仁主场输成 3 比 5，晋级还有多大余地？',
    summary: '从一场失利看懂欧冠积分、直通和附加赛。',
  },
  {
    topic: douyinTopics[1],
    title: '王楚钦和孙颖莎为什么持外卡参加混双？',
    summary: '从一场逆转看懂 WTT 总决赛的参赛资格和单败淘汰制。',
  },
]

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

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>
}) {
  const { category } = await searchParams
  if (category === 'sports' || category === 'tech') {
    return <CategoryPage category={category === 'sports' ? '体育' : '科技'} />
  }
  const [baiduBoard, douyinBriefings] = await Promise.all([
    readBaiduBoardSnapshot().catch(() => undefined),
    readBriefedTopicIds(douyinTopics.map(({ topicId }) => topicId)).catch(
      () => null,
    ),
  ])
  const douyinReady = douyinBriefings?.size === douyinTopics.length
  const readyFeatured = featured.filter(({ topic }) =>
    douyinBriefings?.has(topic.topicId),
  )

  return (
    <main className="shell home">
      <div className="home-intro">
        <h1>热点解读</h1>
      </div>
      <nav className="home-categories home-board-nav" aria-label="首页栏目">
        <a href="#baidu">百度实时热搜</a>
        <a href="#douyin">昨日抖音热榜</a>
        <a href="#featured-stories">精选解读</a>
      </nav>
      <div className="home-boards">
        <TrendingBoard initialBoard={baiduBoard} />
        <section
          className="trending-board"
          id="douyin"
          aria-labelledby="douyin-heading"
        >
          <div className="trending-header">
            <div className="home-intro">
              <h2 id="douyin-heading">昨日抖音热榜</h2>
              <p className="trending-status">
                展前快照 ·{' '}
                <time dateTime={douyinSnapshot.capturedAt}>
                  12 月 9 日 22:05
                </time>
                （北京时间）
              </p>
            </div>
            <a className="trending-source" href={douyinSnapshot.source}>
              查看快照来源 ↗
            </a>
          </div>
          {douyinReady ? (
            <TrendList trends={douyinTopics} linkLabel="阅读解读" />
          ) : (
            <p className="home-status">
              {douyinBriefings
                ? '本期解读整理完成后会在这里发布。'
                : '暂时无法读取本期解读，请稍后再打开。'}
            </p>
          )}
        </section>
      </div>
      <section
        className="home-readings"
        id="featured-stories"
        aria-labelledby="featured-heading"
      >
        <div className="home-intro">
          <h2 id="featured-heading">精选解读</h2>
        </div>
        <div className="home-edition">
          {readyFeatured.map(({ topic, title, summary }) => (
            <article className="home-story" key={topic.topicId}>
              <p className="topic-meta">抖音热榜 · 第 {topic.rank} 条</p>
              <h3>
                <Link href={`/topics/${topic.topicId}`} prefetch={false}>
                  {title}
                </Link>
              </h3>
              <p>{summary}</p>
            </article>
          ))}
          {readyFeatured.length === 0 && (
            <p className="home-status">暂时没有可阅读的精选解读。</p>
          )}
        </div>
      </section>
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

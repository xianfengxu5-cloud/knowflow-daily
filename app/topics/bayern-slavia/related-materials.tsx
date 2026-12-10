import { unstable_cache } from 'next/cache'
import { searchQuestion } from '../../../lib/deepseek/research'
import { featuredTopic } from '../../featured-topic'

const relatedQuestions = [
  {
    title: '比赛集锦',
    query:
      'Bayern Slavia Prag 3:5 Highlights 08.12.2026 site:youtube.com OR site:fcbayern.com',
  },
  {
    title: '欧冠晋级规则',
    query:
      'site:uefa.com 2026/27 Champions League league phase top eight 9 to 24 knockout play-offs format',
  },
]

function isWatchPage(link: string) {
  const { hostname, pathname, searchParams } = new URL(link)
  return (
    ((hostname === 'www.youtube.com' || hostname === 'youtube.com') &&
      pathname === '/watch' &&
      !!searchParams.get('v')) ||
    (hostname === 'youtu.be' && pathname.length > 1) ||
    (hostname === 'fcbayern.com' &&
      /^\/fcbayerntv\/(?:en|de)\/videos?\/(?:2026|spiele\/2026)\//.test(
        pathname,
      )) ||
    (hostname === 'fcbayern.com' &&
      pathname.startsWith('/en/news/2026/12/free-highlights-'))
  )
}

const discoverMaterials = unstable_cache(
  async () => {
    const key = process.env.DEEPSEEK_API_KEY?.trim()
    if (!key) throw new Error('未配置联网搜索。')

    const [videoResults, webResults] = await Promise.all(
      relatedQuestions.map((question) => searchQuestion(question, key, 7)),
    )
    if (videoResults.error && webResults.error)
      throw new Error('暂时无法查找相关推荐。')

    return {
      video: videoResults.sources.find(
        ({ title, url }) =>
          /bayern/i.test(title) && /slavia/i.test(title) && isWatchPage(url),
      ),
      web: webResults.sources.find(
        ({ title, url }) =>
          ['uefa.com', 'www.uefa.com'].includes(new URL(url).hostname) &&
          url !== featuredTopic.sources[0].url &&
          /format|league phase draws|all you need|play-offs/i.test(title),
      ),
      videoError: videoResults.error,
      webError: webResults.error,
    }
  },
  ['bayern-slavia-related-v3'],
  { revalidate: 3600 },
)

export function RelatedMaterialsLoading() {
  return (
    <section className="detail-section" aria-label="相关推荐">
      <h2>相关推荐</h2>
      <p role="status">正在查找相关视频和网页…</p>
    </section>
  )
}

export async function RelatedMaterials() {
  const related = await discoverMaterials().catch(() => undefined)

  return (
    <section className="detail-section" aria-labelledby="related-heading">
      <h2 id="related-heading">相关推荐</h2>
      <ul className="material-list">
        <li>
          <span className="topic-meta">原视频</span>
          <a href={featuredTopic.videoUrl}>打开你提供的抖音视频</a>
          <p>回看最初引发讨论的说法。</p>
        </li>
        {related?.video && (
          <li>
            <span className="topic-meta">联网找到的相关视频</span>
            <a href={related.video.url}>
              {new URL(related.video.url).hostname === 'fcbayern.com'
                ? '前往拜仁官网看比赛集锦'
                : related.video.title}
            </a>
            <p>跳转到视频页面，回看进球和追分过程。</p>
          </li>
        )}
        <li>
          <span className="topic-meta">官方网页</span>
          <a href={featuredTopic.sources[0].url}>查看欧足联比赛记录</a>
          <p>核对比分、进球和换人时间。</p>
        </li>
        {related?.web && related.web.url !== featuredTopic.sources[0].url && (
          <li>
            <span className="topic-meta">联网找到的相关网页</span>
            <a href={related.web.url}>前往欧足联了解欧冠晋级规则</a>
            <p>了解哪些名次能直接晋级，哪些球队要打附加赛。</p>
          </li>
        )}
      </ul>
      {!related ? (
        <p className="topic-meta">暂时无法补充联网推荐，可以先查看上方资料。</p>
      ) : (
        <>
          {!related.video && (
            <p className="topic-meta">
              {related.videoError
                ? '相关视频搜索暂未完成。'
                : '本轮未找到可推荐的相关视频。'}
            </p>
          )}
          {related.webError && (
            <p className="topic-meta">相关网页搜索暂未完成。</p>
          )}
        </>
      )}
    </section>
  )
}

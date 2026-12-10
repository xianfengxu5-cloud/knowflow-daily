import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import {
  type EventReport,
  findEventUpdates,
  summarizeEventStart,
} from '../../../lib/deepseek/event-updates'
import { fetchBody } from '../../../lib/deepseek/research'
import { TopicFigure } from '../../topic-figure'

const backgroundReport = {
  title: '杭州网 · 快递员拦下高价到付保健品',
  url: 'https://ori.hangzhou.com.cn/ornews/content/2025-02/28/content_8870340.htm',
  publishedAt: '2025-02-28',
}
const firstReport = {
  title: '潇湘晨报 · 到付快递暗访调查',
  url: 'https://www.xxcb.cn/details/2q8biSYgB6b157fe882601fccf245bcf3.html',
  publishedAt: '2026-12-07',
}
const regulatorReport = {
  title: '潇湘晨报 · 南昌多部门介入调查',
  url: 'https://finance.sina.cn/2026-12-09/detail-inkcnwnr2714707.d.html',
  publishedAt: '2026-12-09',
}
const companyResponse = {
  title: '每日经济新闻 · 顺丰回应',
  url: 'https://www.nbd.com.cn/articles/2026-12-09/4673951.html',
  publishedAt: '2026-12-09',
}

async function readReport(report: Omit<EventReport, 'body'>, secret: string) {
  const { body } = await fetchBody(report.url, secret)
  if (!body) throw new Error(`暂时未读到「${report.title}」的正文。`)
  return { ...report, body }
}

async function ReplayUpdates({
  original,
  background,
  secret,
}: {
  original: EventReport
  background: EventReport
  secret: string
}) {
  try {
    const [regulator, company] = await Promise.all([
      readReport(regulatorReport, secret),
      Promise.any([
        readReport(companyResponse, secret),
        readReport(
          {
            ...companyResponse,
            title: '东方财富网 · 顺丰回应（每日经济新闻）',
            url: 'https://finance.eastmoney.com/a/202612093951375031.html',
          },
          secret,
        ),
      ]).catch(() => {
        throw new Error('暂时未读到顺丰回应的正文。')
      }),
    ])
    const updates = await findEventUpdates(
      {
        title: original.title,
        earliestDate: original.publishedAt,
        knownUrls: [original.url],
        knownFacts: original.body,
      },
      [
        {
          ...original,
          url: `${original.url}?replay=duplicate`,
          publishedAt: regulator.publishedAt,
        },
        background,
        regulator,
        company,
      ],
      secret,
    )
    return (
      <section className="briefing-section" aria-labelledby="replay-updates">
        <p className="topic-meta">
          <time dateTime="2026-12-09">2026 年 12 月 9 日</time>
        </p>
        <h2 id="replay-updates">顺丰回应后，新增了什么</h2>
        {updates.length ? (
          <ol className="briefing-timeline">
            {updates.map(({ text, reports }) => (
              <li key={text}>
                <p>{text}</p>
                <ul className="candidate-links">
                  {reports.map((report) => (
                    <li key={report.url}>
                      <a href={report.url}>{report.title}</a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <p>比对完成，所读报道里没有可加入的实质进展。</p>
        )}
      </section>
    )
  } catch (error) {
    return (
      <p className="topic-meta" role="status">
        {error instanceof Error ? error.message : '本次比对暂未完成。'}
        已经生成的早期内容仍可阅读，刷新页面可重试。
      </p>
    )
  }
}

async function ReplayBriefing() {
  try {
    const secret = process.env.DEEPSEEK_API_KEY?.trim()
    if (!secret) throw new Error('本地服务尚未配置 DeepSeek 密钥。')
    const [original, background] = await Promise.all([
      readReport(firstReport, secret),
      readReport(backgroundReport, secret),
    ])
    const baseline = await summarizeEventStart(original, background, secret)
    return (
      <div className="topic-briefing">
        <section className="briefing-section">
          <p className="topic-meta">
            <time dateTime={background.publishedAt}>2025 年 2 月 28 日</time>
            {' · 相关案例'}
          </p>
          <h2>杭州的到付件在付款前被拦下</h2>
          <p>{baseline.background}</p>
          <a href={background.url}>{background.title}</a>
        </section>
        <section className="briefing-section">
          <p className="topic-meta">
            <time dateTime={original.publishedAt}>2026 年 12 月 7 日</time>
            {' · 首次报道'}
          </p>
          <h2>梅州老人收到 107 个到付件</h2>
          <p>{baseline.original}</p>
          <a href={original.url}>{original.title}</a>
        </section>
        <Suspense
          fallback={
            <p className="topic-meta" role="status">
              正在比对 12 月 9 日的报道，找出同一事件的新增进展…
            </p>
          }
        >
          <ReplayUpdates
            original={original}
            background={background}
            secret={secret}
          />
        </Suspense>
        <section className="briefing-section briefing-concept">
          <h2>有运单，为什么还找不到卖家</h2>
          <TopicFigure
            visual={{
              title: '到付时，包裹和货款怎么走',
              kind: 'flow',
              caption:
                '运单记录包裹的去向。要确认卖家是谁，还要核对订单、付款记录和商家信息。',
              rows: [
                { label: '包裹', steps: ['卖家发货', '快递配送', '买家收货'] },
                {
                  label: '货款',
                  steps: ['买家付款', '快递代收', '卖家收款'],
                  direction: 'reverse',
                },
              ],
              sources: [],
            }}
          />
          <a href="https://www.sf-express.com/chn/sc/express/add-service/cod">
            顺丰代收货款说明
          </a>
        </section>
      </div>
    )
  } catch (error) {
    return (
      <p className="topic-meta" role="status">
        {error instanceof Error ? error.message : '暂时无法整理早期报道。'}
        刷新页面可重试。
      </p>
    )
  }
}

export default function ReplayPage() {
  if (process.env.NODE_ENV !== 'development') notFound()
  return (
    <main className="shell detail topic-detail">
      <Link className="back-link" href="/">
        返回热搜榜
      </Link>
      <article>
        <p className="topic-meta">新闻追踪演练</p>
        <h1>107 个到付快递之后，顺丰回应了什么</h1>
        <Suspense
          fallback={
            <p className="topic-meta" role="status">
              正在读取去年的案例和今年的首次报道…
            </p>
          }
        >
          <ReplayBriefing />
        </Suspense>
      </article>
    </main>
  )
}

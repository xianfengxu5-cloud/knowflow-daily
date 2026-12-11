import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="shell detail">
      <section className="not-found-card" aria-labelledby="not-found-title">
        <span className="home-edition-badge">404 · 页面未找到</span>
        <h1 id="not-found-title">这篇热点暂时找不到啦</h1>
        <p className="home-tagline">
          可能是链接输入有误，或者该词条已经归档。你可以回首页看今日日刊，或去知识图谱里按领域探索。
        </p>
        <div className="not-found-actions">
          <Link className="button" href="/">
            返回昨日热点日刊
          </Link>
          <Link className="reset-filter-button" href="/explore">
            探索新闻知识图谱 →
          </Link>
        </div>
      </section>
    </main>
  )
}

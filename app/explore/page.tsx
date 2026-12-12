import Link from 'next/link'

export const revalidate = 300

import type { KnowledgeCard } from '../../lib/deepseek/card'
import { classifyTopicDomain } from '../../lib/discovery/categories'
import { createClient } from '../../lib/supabase/server'
import { type GraphTopicNode, KnowledgeGraphExplorer } from './knowledge-graph'

export const metadata = {
  title: '知识图谱探索 · 轻知 KnowFlow',
  description: '通过交互式新闻知识图谱，把碎片热点串联成可复用的常识网络。',
}

export default async function ExplorePage() {
  const supabase = await createClient()
  const [cardsRes, topicsRes] = await Promise.all([
    supabase
      .from('knowledge_cards')
      .select('topic_id, card, created_at')
      .order('created_at', { ascending: false })
      .limit(180)
      .abortSignal(AbortSignal.timeout(5_000)),
    supabase
      .from('hot_topics')
      .select('id, title, candidate')
      .limit(300)
      .abortSignal(AbortSignal.timeout(5_000)),
  ])

  const titles = new Map(
    (topicsRes.data ?? []).map((row) => {
      const candidate = (row.candidate ?? {}) as { zhTitle?: string }
      const zh = candidate.zhTitle?.trim()
      const raw = ((row.title as string) ?? '').trim()
      return [row.id as string, zh || raw]
    }),
  )

  const nodes: GraphTopicNode[] = []
  for (const row of cardsRes.data ?? []) {
    const topicId = row.topic_id as string
    if (
      topicId.startsWith('bili-') ||
      topicId.startsWith('sec-') ||
      topicId === 'edition-global-latest'
    )
      continue
    const card = row.card as KnowledgeCard | null
    const title =
      titles.get(topicId)?.trim() || card?.reading?.question?.trim() || ''
    if (!title || !card) continue

    const summary =
      card.reading?.lead?.text?.trim() ||
      card.match?.[0]?.text?.trim() ||
      undefined
    const concept =
      card.headlines?.claim?.trim() ||
      card.headlines?.qualification?.trim() ||
      title.slice(0, 14)
    const domain = classifyTopicDomain(
      title,
      `${concept} ${summary ?? ''}`,
      topicId,
    )

    nodes.push({
      topicId,
      title,
      concept,
      summary,
      domain,
      sourceCount: Array.isArray(card.sources) ? card.sources.length : 0,
    })
  }

  return (
    <main className="shell home">
      <Link className="back-link" href="/">
        返回今日早报
      </Link>
      <div className="home-intro">
        <p className="home-edition-badge">从热点到常识 · 交互式图谱</p>
        <h1>新闻知识图谱</h1>
        <p className="home-tagline">
          每一条热搜背后都有一个可复用的规律。点击节点，沿着概念网络自由探索。
        </p>
      </div>
      <KnowledgeGraphExplorer nodes={nodes} totalArchive={nodes.length} />
    </main>
  )
}

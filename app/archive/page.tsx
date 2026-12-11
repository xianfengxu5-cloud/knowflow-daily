import Link from 'next/link'

export const revalidate = 300

import type { KnowledgeCard } from '../../lib/deepseek/card'
import { classifyTopicDomain } from '../../lib/discovery/categories'
import {
  GLOBAL_PLATFORM_META,
  globalPlatformFromTopicId,
} from '../../lib/discovery/signal-modules'
import { createClient } from '../../lib/supabase/server'
import {
  type ArchiveArticle,
  ArchiveBrowser,
  type ArchiveDayGroup,
} from './archive-browser'

export const metadata = {
  title: '往期日刊归档 · KnowFlow',
  description: '按日期回看 KnowFlow 每日归档的热点深度解读，好内容永不丢失。',
}

function beijingDateKey(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '2026-12-10'
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '12'
  const d = parts.find((p) => p.type === 'day')?.value ?? '10'
  return `${y}-${m}-${d}`
}

function formatDayLabel(dayKey: string) {
  const [, month, day] = dayKey.split('-')
  return `${Number.parseInt(month, 10)} 月 ${Number.parseInt(day, 10)} 日`
}

function boardLabelFor(topicId: string) {
  const gp = globalPlatformFromTopicId(topicId)
  if (gp) return GLOBAL_PLATFORM_META[gp].name
  if (topicId.startsWith('baidu-')) return '历史归档'
  if (topicId.startsWith('douyin-')) return '历史归档'
  if (topicId.startsWith('juejin-')) return '掘金 AI'
  if (topicId.startsWith('qbit-')) return '量子位'
  if (topicId.startsWith('ithome-')) return '科技快讯'
  return '站内精选'
}

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const { date } = await searchParams
  const supabase = await createClient()
  const [cardsRes, topicsRes] = await Promise.all([
    supabase
      .from('knowledge_cards')
      .select('topic_id, card, created_at')
      .order('created_at', { ascending: false })
      .limit(300)
      .abortSignal(AbortSignal.timeout(5_000)),
    supabase
      .from('hot_topics')
      .select('id, title, candidate')
      .limit(400)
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

  const grouped = new Map<string, ArchiveArticle[]>()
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

    const day = beijingDateKey(row.created_at as string)
    const summary =
      card.reading?.lead?.text?.trim() ||
      card.match?.[0]?.text?.trim() ||
      undefined
    const domain = classifyTopicDomain(title, summary ?? '', topicId)

    const list = grouped.get(day) ?? []
    list.push({
      topicId,
      title,
      summary,
      sourceCount: Array.isArray(card.sources) ? card.sources.length : 0,
      domain,
      boardLabel: boardLabelFor(topicId),
      day,
    })
    grouped.set(day, list)
  }

  const groups: ArchiveDayGroup[] = [...grouped.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, items]) => ({
      day,
      label: formatDayLabel(day),
      items,
    }))

  const totalCount = groups.reduce((acc, g) => acc + g.items.length, 0)

  return (
    <main className="shell home">
      <Link className="back-link" href="/">
        返回昨日热点日刊
      </Link>
      <div className="home-intro">
        <p className="home-edition-badge">
          永久归档 · 共 {groups.length} 期 · {totalCount} 篇已核对解读
        </p>
        <h1>往期日刊</h1>
        <p className="home-tagline">
          每一期解读都会永久保留在数据库里，随时按日期翻阅回看。
        </p>
      </div>
      <ArchiveBrowser groups={groups} initialDay={date} />
    </main>
  )
}

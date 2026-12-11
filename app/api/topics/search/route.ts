import type { KnowledgeCard } from '../../../../lib/deepseek/card'
import {
  classifyTopicDomain,
  type DomainFilter,
  domainFilters,
  type TopicDomain,
} from '../../../../lib/discovery/categories'
import {
  GLOBAL_PLATFORM_META,
  globalPlatformFromTopicId,
  isGlobalSignalTopicId,
} from '../../../../lib/discovery/signal-modules'
import { createClient } from '../../../../lib/supabase/server'

export type SearchTopicItem = {
  topicId: string
  title: string
  originalTitle?: string
  summary?: string
  sourceCount?: number
  metaLabel?: string
  domain: TopicDomain
  boardLabel: string
  curatedAt?: string
  createdAt: string
}

function boardLabelFor(topicId: string): string {
  const gp = globalPlatformFromTopicId(topicId)
  if (gp) return GLOBAL_PLATFORM_META[gp].name
  if (topicId.startsWith('baidu-')) return '历史归档'
  if (topicId.startsWith('douyin-')) return '历史归档'
  if (topicId.startsWith('bili-')) return 'B站热门'
  if (topicId.startsWith('ithome-')) return 'IT之家'
  if (topicId.startsWith('juejin-')) return '掘金 AI'
  if (topicId.startsWith('qbit-')) return '量子位'
  return '站内精选'
}

function isDomainFilter(value: string): value is DomainFilter {
  return (domainFilters as readonly string[]).includes(value)
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const rawQuery = (searchParams.get('q') ?? '').trim().slice(0, 60)
  const rawDomain = (searchParams.get('domain') ?? '全部').trim()
  const domain: DomainFilter = isDomainFilter(rawDomain) ? rawDomain : '全部'
  const limitParam = Number.parseInt(searchParams.get('limit') ?? '24', 10)
  const limit = Number.isFinite(limitParam)
    ? Math.min(Math.max(limitParam, 1), 40)
    : 24

  try {
    const supabase = await createClient()
    const [cardsRes, topicsRes] = await Promise.all([
      supabase
        .from('knowledge_cards')
        .select('topic_id, card, created_at')
        .order('created_at', { ascending: false })
        .limit(200)
        .abortSignal(AbortSignal.timeout(4_500)),
      supabase
        .from('hot_topics')
        .select('id, title, curated_at, candidate')
        .order('curated_at', { ascending: false })
        .limit(300)
        .abortSignal(AbortSignal.timeout(4_500)),
    ])

    if (cardsRes.error || topicsRes.error) {
      return Response.json(
        { error: '暂时无法搜索历史解读，请稍后再试。', items: [], total: 0 },
        { status: 503 },
      )
    }

    const topicMeta = new Map(
      topicsRes.data.map((row) => {
        const candidate = (row.candidate ?? {}) as {
          zhTitle?: string
          zhSummary?: string
        }
        return [
          row.id as string,
          {
            title: (row.title as string) ?? '',
            zhTitle: candidate.zhTitle?.trim() || undefined,
            zhSummary: candidate.zhSummary?.trim() || undefined,
            curatedAt: (row.curated_at as string | null) ?? undefined,
          },
        ]
      }),
    )

    const terms = rawQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((part) => part.length > 0)

    const matched: SearchTopicItem[] = []
    const seenIds = new Set<string>()

    for (const row of cardsRes.data) {
      const topicId = row.topic_id as string
      if (topicId.startsWith('sec-') || topicId === 'edition-global-latest') {
        continue
      }
      seenIds.add(topicId)
      const meta = topicMeta.get(topicId)
      const card = row.card as KnowledgeCard | null
      const rawTitle = meta?.title?.trim() || ''
      const question = card?.reading?.question?.trim() || ''
      const isAsciiRaw =
        rawTitle.length > 0 &&
        rawTitle.replace(/[^A-Za-z0-9]/g, '').length / rawTitle.length > 0.55
      const zhTitle = meta?.zhTitle || (isAsciiRaw ? question : undefined)
      const title = zhTitle || rawTitle || question
      const originalTitle =
        zhTitle && rawTitle && zhTitle !== rawTitle ? rawTitle : undefined
      if (!title) continue

      const summary =
        card?.reading?.lead?.text?.trim() ||
        meta?.zhSummary ||
        card?.match?.[0]?.text?.trim() ||
        undefined
      const sourceCount =
        Array.isArray(card?.sources) && card.sources.length > 0
          ? card.sources.length
          : undefined
      const itemDomain = classifyTopicDomain(
        title,
        `${rawTitle} ${question} ${summary ?? ''}`,
        topicId,
      )

      if (domain !== '全部' && itemDomain !== domain) continue

      if (terms.length > 0) {
        const haystack =
          `${title} ${rawTitle} ${question} ${summary ?? ''} ${itemDomain}`.toLowerCase()
        if (!terms.every((term) => haystack.includes(term))) continue
      }

      matched.push({
        topicId,
        title,
        originalTitle,
        summary,
        sourceCount,
        domain: itemDomain,
        boardLabel: boardLabelFor(topicId),
        curatedAt: meta?.curatedAt,
        createdAt: row.created_at as string,
      })
    }

    for (const row of topicsRes.data) {
      const topicId = row.id as string
      if (
        seenIds.has(topicId) ||
        topicId.startsWith('sec-') ||
        topicId === 'edition-global-latest' ||
        (!isGlobalSignalTopicId(topicId) &&
          !topicId.startsWith('juejin-') &&
          !topicId.startsWith('qbit-'))
      ) {
        continue
      }
      const rawTitle = ((row.title as string) ?? '').trim()
      if (!rawTitle) continue
      const candidate = (row.candidate ?? {}) as {
        zhTitle?: string
        zhSummary?: string
        summary?: string
        metaLabel?: string
        capturedAt?: string
      }
      const zhTitle = candidate.zhTitle?.trim() || undefined
      const title = zhTitle || rawTitle
      const originalTitle =
        zhTitle && zhTitle !== rawTitle ? rawTitle : undefined
      const summary =
        candidate.zhSummary?.trim() || candidate.summary?.trim() || undefined
      const itemDomain = classifyTopicDomain(
        title,
        `${rawTitle} ${summary ?? ''}`,
        topicId,
      )
      if (domain !== '全部' && itemDomain !== domain) continue

      if (terms.length > 0) {
        const haystack =
          `${title} ${rawTitle} ${summary ?? ''} ${itemDomain} ${boardLabelFor(topicId)}`.toLowerCase()
        if (!terms.every((term) => haystack.includes(term))) continue
      }

      matched.push({
        topicId,
        title,
        originalTitle,
        summary,
        metaLabel: candidate.metaLabel?.trim() || undefined,
        domain: itemDomain,
        boardLabel: boardLabelFor(topicId),
        curatedAt: (row.curated_at as string | null) ?? undefined,
        createdAt: candidate.capturedAt ?? ((row.curated_at as string) || ''),
      })
    }

    return Response.json(
      {
        items: matched.slice(0, limit),
        total: matched.length,
        totalArchive: cardsRes.data.length,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      },
    )
  } catch {
    return Response.json(
      { error: '搜索请求超时，请稍后重试。', items: [], total: 0 },
      { status: 504 },
    )
  }
}

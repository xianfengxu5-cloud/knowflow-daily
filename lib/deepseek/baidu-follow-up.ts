import 'server-only'

import {
  readTopicEvidence,
  type SavedKnowledgeCard,
  saveTopicFollowUp,
} from '../supabase/knowledge-cards'
import { type EventReport, findEventUpdates } from './event-updates'
import { fetchBody, type Source, searchQuestion } from './research'

const beijingDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function reportDate(source: Source) {
  if (
    source.publishedAt &&
    /T.+(?:Z|[+-]\d{2}:?\d{2})$/i.test(source.publishedAt)
  ) {
    const timestamp = Date.parse(source.publishedAt)
    if (Number.isFinite(timestamp)) return beijingDate.format(timestamp)
  }
  const metadata = source.publishedAt?.match(
    /^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})(?!\d)/,
  )
  const path = new URL(source.url).pathname.match(
    /(?:^|[/_t])(20\d\d)[-/]?(\d\d)[-/]?(\d\d)(?!\d)/,
  )
  const match = metadata ?? path
  if (!match) return
  const [, year, month, day] = match
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  const parsed = new Date(date)
  if (
    !Number.isNaN(parsed.valueOf()) &&
    parsed.toISOString().startsWith(date)
  ) {
    return date
  }
}

export async function checkBaiduFollowUp(
  topicId: string,
  topic: { title: string; boardDate: string },
  saved: SavedKnowledgeCard,
  key: string,
) {
  const startedAt = new Date()
  const today = beijingDate.format(startedAt)
  const { card } = saved
  const title = topic.title.slice(0, 95)
  const groups = await Promise.all([
    searchQuestion(
      { title: '后续报道', query: `${title} 后续 最新进展` },
      key,
      5,
    ),
    searchQuestion(
      {
        title: '原始回应',
        query: `${title} 官方 通报 回应 ${topic.boardDate.slice(0, 4)}`,
      },
      key,
      5,
    ),
  ])
  if (groups.every((group) => group.error)) {
    throw new Error('暂时未能搜索后续报道。')
  }

  const knownUrls = card.sources.map(({ url }) => url)
  const seen = new Set(knownUrls)
  const candidates = []
  for (const { sources } of groups) {
    for (const source of sources) {
      if (seen.has(source.url)) continue
      seen.add(source.url)
      const publishedAt = reportDate(source)
      if (
        publishedAt &&
        publishedAt >= topic.boardDate &&
        publishedAt <= today
      ) {
        candidates.push({ ...source, publishedAt })
      }
    }
  }
  candidates.sort((left, right) =>
    right.publishedAt.localeCompare(left.publishedAt),
  )
  const fetched = await Promise.all(
    candidates.slice(0, 6).map(async (source) => ({
      ...source,
      ...(await fetchBody(source.url, key)),
    })),
  )
  const reports = fetched.filter(
    (source): source is typeof source & EventReport => !!source.body,
  )
  if (fetched.length && !reports.length) {
    throw new Error('找到了可能相关的报道，但暂时没能读取正文。')
  }

  const knownFacts = [
    ...card.match,
    ...(card.timeline ?? []),
    ...(card.attention?.points ?? []),
    ...card.qualification,
    ...card.claim,
    ...(card.developments ?? []),
  ]
    .map(({ text }) => text)
    .join('\n')
  const updates = await findEventUpdates(
    {
      title: topic.title,
      earliestDate: topic.boardDate,
      knownUrls,
      knownFacts,
      priorEvidence: reports.length
        ? (await readTopicEvidence(topicId)).map(({ body }) => body)
        : [],
    },
    reports,
    key,
  )
  let nextId = Math.max(0, ...card.sources.map(({ id }) => id)) + 1
  const used = new Map<string, EventReport & { id: number }>()
  const developments = updates.map(({ text, reports }) => ({
    text,
    publishedAt:
      reports
        .map(({ publishedAt }) => publishedAt)
        .sort()
        .at(-1) ?? '',
    sources: reports.map((report) => {
      const existing = used.get(report.url)
      if (existing) return existing.id
      const id = nextId++
      used.set(report.url, { ...report, id })
      return id
    }),
  }))
  const evidence = [...used.values()]
  return saveTopicFollowUp(
    topicId,
    saved,
    {
      ...card,
      followUpCheckedAt: startedAt.toISOString(),
      ...(developments.length && {
        developments: [...developments, ...(card.developments ?? [])],
        sources: [
          ...card.sources,
          ...evidence.map(({ id, title, url }) => ({
            id,
            title,
            url,
            hasBody: true,
          })),
        ],
      }),
    },
    evidence,
  )
}

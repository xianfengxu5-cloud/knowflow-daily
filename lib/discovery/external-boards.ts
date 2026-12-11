import 'server-only'

import { createHash } from 'node:crypto'
import { isGlobalSignalTopicId } from './signal-modules'

export type ExternalBoardPlatform = 'bilibili' | 'ithome' | 'juejin' | 'qbitai'

export type ExternalTrendItem = {
  rank: number
  topicId: string
  platform: ExternalBoardPlatform
  title: string
  summary?: string
  sourceUrl: string
  metaLabel?: string
  capturedAt: string
}

export type ExternalBoardResult = {
  items: ExternalTrendItem[]
  capturedAt: string
  sourceUrl: string
  failed: boolean
}

export const bilibiliBoardUrl = 'https://www.bilibili.com/v/popular/all'
export const ithomeBoardUrl = 'https://www.ithome.com/'
export const juejinAiBoardUrl = 'https://juejin.cn/ai'
export const qbitaiBoardUrl = 'https://www.qbitai.com/'

export function isBilibiliTopicId(id: string) {
  return /^bili-[A-Za-z0-9_-]{6,24}$/.test(id)
}

export function isIthomeTopicId(id: string) {
  return /^ithome-[a-f0-9]{16}$/.test(id)
}

export function isJuejinTopicId(id: string) {
  return /^juejin-\d{10,24}$/.test(id)
}

export function isQbitaiTopicId(id: string) {
  return /^qbit-[a-f0-9]{16}$/.test(id)
}

export function isExternalBoardTopicId(id: string) {
  return (
    isGlobalSignalTopicId(id) ||
    isBilibiliTopicId(id) ||
    isIthomeTopicId(id) ||
    isJuejinTopicId(id) ||
    isQbitaiTopicId(id)
  )
}

function decodeHtmlEntities(input: string) {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number.parseInt(code, 10)
      return Number.isFinite(num) ? String.fromCodePoint(num) : ''
    })
}

function cleanSnippet(raw: string, maxLen = 130) {
  const plain = decodeHtmlEntities(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return undefined
  return plain.length > maxLen ? `${plain.slice(0, maxLen).trim()}…` : plain
}

function extractXmlTag(block: string, tag: string) {
  const match = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'),
  )
  return match?.[1]?.trim() ?? ''
}

type BilibiliPopularResponse = {
  code?: number
  data?: {
    list?: {
      bvid?: string
      title?: string
      desc?: string
      tname?: string
      owner?: { name?: string }
      rcmd_reason?: { content?: string }
      stat?: { view?: number }
    }[]
  }
}

function formatViews(views?: number) {
  if (!views || views < 1000) return ''
  if (views >= 10_000) return `${(views / 10_000).toFixed(1)}万播放`
  return `${views}播放`
}

export async function readBilibiliBoard(): Promise<ExternalBoardResult> {
  const capturedAt = new Date().toISOString()
  try {
    const response = await fetch(
      'https://api.bilibili.com/x/web-interface/popular?ps=10&pn=1',
      {
        next: { revalidate: 300 },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Referer: 'https://www.bilibili.com/',
        },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!response.ok) throw new Error('bilibili request failed')
    const json = (await response.json()) as BilibiliPopularResponse
    const list = json.data?.list ?? []
    const items: ExternalTrendItem[] = []

    for (const entry of list) {
      const bvid = entry.bvid?.trim()
      const title = cleanSnippet(entry.title ?? '', 90)
      if (!bvid || !title) continue

      const reason = cleanSnippet(entry.rcmd_reason?.content ?? '', 30)
      const desc = cleanSnippet(entry.desc ?? '', 120)
      const author = entry.owner?.name?.trim()
      const channel = entry.tname?.trim()
      const views = formatViews(entry.stat?.view)
      const fallback = [channel, author ? `UP主：${author}` : '']
        .filter(Boolean)
        .join(' · ')
      const summary =
        desc && desc !== '-'
          ? reason && !desc.includes(reason)
            ? `${reason}。${desc}`
            : desc
          : reason || fallback || undefined

      items.push({
        rank: items.length + 1,
        topicId: `bili-${bvid}`,
        platform: 'bilibili',
        title,
        summary,
        sourceUrl: `https://www.bilibili.com/video/${bvid}`,
        metaLabel: [channel, views].filter(Boolean).join(' · ') || undefined,
        capturedAt,
      })
      if (items.length >= 10) break
    }

    return {
      items,
      capturedAt,
      sourceUrl: bilibiliBoardUrl,
      failed: items.length === 0,
    }
  } catch {
    return {
      items: [],
      capturedAt,
      sourceUrl: bilibiliBoardUrl,
      failed: true,
    }
  }
}

export async function readIthomeBoard(): Promise<ExternalBoardResult> {
  const capturedAt = new Date().toISOString()
  try {
    const response = await fetch('https://www.ithome.com/rss/', {
      next: { revalidate: 300 },
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(7_000),
    })
    if (!response.ok) throw new Error('ithome request failed')
    const xml = await response.text()
    const rawItems = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
    const items: ExternalTrendItem[] = []

    for (const block of rawItems) {
      const title = cleanSnippet(extractXmlTag(block, 'title'), 90)
      const rawLink = decodeHtmlEntities(extractXmlTag(block, 'link')).trim()
      const link = rawLink.startsWith('http://')
        ? rawLink.replace('http://', 'https://')
        : rawLink
      if (!title || !/^https?:\/\//i.test(link)) continue

      const summary = cleanSnippet(extractXmlTag(block, 'description'), 130)
      const hash = createHash('sha256').update(link).digest('hex').slice(0, 16)

      items.push({
        rank: items.length + 1,
        topicId: `ithome-${hash}`,
        platform: 'ithome',
        title,
        summary,
        sourceUrl: link,
        metaLabel: 'IT之家科技快讯',
        capturedAt,
      })
      if (items.length >= 10) break
    }

    return {
      items,
      capturedAt,
      sourceUrl: ithomeBoardUrl,
      failed: items.length === 0,
    }
  } catch {
    return {
      items: [],
      capturedAt,
      sourceUrl: ithomeBoardUrl,
      failed: true,
    }
  }
}

type JuejinRankResponse = {
  err_no?: number
  data?: {
    content?: {
      content_id?: string
      title?: string
      brief?: string
    }
    content_counter?: {
      view?: number
      hot_rank?: number
    }
    author?: {
      name?: string
    }
  }[]
}

async function readJuejinAiItems(
  capturedAt: string,
): Promise<ExternalTrendItem[]> {
  try {
    const response = await fetch(
      'https://api.juejin.cn/content_api/v1/content/article_rank?category_id=6809637773935378440&type=hot',
      {
        next: { revalidate: 300 },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!response.ok) return []
    const json = (await response.json()) as JuejinRankResponse
    const rows = json.data ?? []
    const items: ExternalTrendItem[] = []
    for (const row of rows) {
      const id = row.content?.content_id?.trim()
      const title = cleanSnippet(row.content?.title ?? '', 90)
      if (!id || !title) continue
      const brief = cleanSnippet(row.content?.brief ?? '', 125)
      const author = row.author?.name?.trim()
      const hot = row.content_counter?.hot_rank
      const fallback = [
        author ? `作者：${author}` : '',
        hot ? `掘金本周热度 ${hot}` : '掘金人工智能热榜',
      ]
        .filter(Boolean)
        .join(' · ')
      items.push({
        rank: items.length + 1,
        topicId: `juejin-${id}`,
        platform: 'juejin',
        title,
        summary: brief || fallback,
        sourceUrl: `https://juejin.cn/post/${id}`,
        metaLabel: '掘金 · AI 热门',
        capturedAt,
      })
      if (items.length >= 6) break
    }
    return items
  } catch {
    return []
  }
}

async function readQbitaiItems(
  capturedAt: string,
): Promise<ExternalTrendItem[]> {
  try {
    const response = await fetch('https://www.qbitai.com/feed', {
      next: { revalidate: 300 },
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      signal: AbortSignal.timeout(7_000),
    })
    if (!response.ok) return []
    const xml = await response.text()
    const rawItems = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
    const items: ExternalTrendItem[] = []
    for (const block of rawItems) {
      const title = cleanSnippet(extractXmlTag(block, 'title'), 90)
      const rawLink = decodeHtmlEntities(extractXmlTag(block, 'link')).trim()
      const link = rawLink.startsWith('http://')
        ? rawLink.replace('http://', 'https://')
        : rawLink
      if (!title || !/^https?:\/\//i.test(link)) continue
      const summary = cleanSnippet(extractXmlTag(block, 'description'), 125)
      const hash = createHash('sha256').update(link).digest('hex').slice(0, 16)
      items.push({
        rank: items.length + 1,
        topicId: `qbit-${hash}`,
        platform: 'qbitai',
        title,
        summary: summary || '量子位人工智能每日前沿快讯。',
        sourceUrl: link,
        metaLabel: '量子位 · AI 最新',
        capturedAt,
      })
      if (items.length >= 6) break
    }
    return items
  } catch {
    return []
  }
}

export async function readAiFrontierBoard(): Promise<ExternalBoardResult> {
  const capturedAt = new Date().toISOString()
  const [qbitItems, juejinItems] = await Promise.all([
    readQbitaiItems(capturedAt),
    readJuejinAiItems(capturedAt),
  ])

  const merged: ExternalTrendItem[] = []
  const maxPairs = Math.max(qbitItems.length, juejinItems.length)
  for (let i = 0; i < maxPairs && merged.length < 10; i++) {
    if (qbitItems[i] && merged.length < 10) {
      merged.push({ ...qbitItems[i], rank: merged.length + 1 })
    }
    if (juejinItems[i] && merged.length < 10) {
      merged.push({ ...juejinItems[i], rank: merged.length + 1 })
    }
  }

  return {
    items: merged,
    capturedAt,
    sourceUrl: qbitaiBoardUrl,
    failed: merged.length === 0,
  }
}

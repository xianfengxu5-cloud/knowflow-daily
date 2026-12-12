import 'server-only'

import { createHash } from 'node:crypto'
import {
  GLOBAL_PLATFORM_META,
  type GlobalSignalPlatform,
  globalPlatformFromTopicId,
  isGlobalSignalTopicId,
  SIGNAL_MODULES,
  type SignalModuleId,
  type SignalModuleMeta,
  type SignalRegion,
} from './signal-modules'

export {
  GLOBAL_PLATFORM_META,
  type GlobalSignalPlatform,
  globalPlatformFromTopicId,
  isGlobalSignalTopicId,
  SIGNAL_MODULES,
  type SignalModuleId,
  type SignalModuleMeta,
  type SignalRegion,
}

export type GlobalSignalItem = {
  rank: number
  topicId: string
  moduleId: SignalModuleId
  platform: GlobalSignalPlatform
  region: SignalRegion
  sourceName: string
  title: string
  originalTitle?: string
  summary?: string
  imageUrl?: string
  publishedAt?: string
  sourceUrl: string
  metaLabel?: string
  capturedAt: string
}

export type GlobalModuleResult = {
  moduleId: SignalModuleId
  items: GlobalSignalItem[]
  capturedAt: string
  failed: boolean
}

const USER_AGENT = 'KnowFlowResearch/1.0 (contact@knowflow.example)'

function hashId(prefix: GlobalSignalPlatform, seed: string) {
  const hash = createHash('sha256').update(seed).digest('hex').slice(0, 16)
  return `${prefix}-${hash}`
}

function decodeEntities(input: string) {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number.parseInt(code, 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : ''
    })
}

function cleanText(raw: string, maxLen = 180) {
  const plain = decodeEntities(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return undefined
  return plain.length > maxLen ? `${plain.slice(0, maxLen).trim()}…` : plain
}

function extractTag(block: string, tag: string) {
  const match = block.match(
    new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'),
  )
  return match?.[1]?.trim() ?? ''
}

function normalizeImageUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  let url = decodeEntities(raw).trim()
  if (url.startsWith('//')) url = `https:${url}`
  if (url.startsWith('http://')) url = url.replace(/^http:\/\//i, 'https://')
  if (!/^https:\/\//i.test(url)) return undefined
  if (
    /1x1|spacer|pixel|feedburner|doubleclick|scorecardresearch|gravatar|emoji|twemoji|\/avatar\/|\.svg(\?|$)/i.test(
      url,
    )
  ) {
    return undefined
  }
  return url
}

function extractImageUrl(block: string): string | undefined {
  const mediaMatch = block.match(
    /<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i,
  )
  if (mediaMatch?.[1]) {
    const clean = normalizeImageUrl(mediaMatch[1])
    if (clean) return clean
  }
  const enclosureMatch = block.match(
    /<enclosure[^>]+url=["']([^"']+)["'][^>]*>/i,
  )
  if (
    enclosureMatch?.[1] &&
    (/image\//i.test(enclosureMatch[0]) ||
      /\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(enclosureMatch[1]))
  ) {
    const clean = normalizeImageUrl(enclosureMatch[1])
    if (clean) return clean
  }
  const htPicture = extractTag(block, 'ht:picture')
  if (htPicture) {
    const clean = normalizeImageUrl(htPicture)
    if (clean) return clean
  }
  const decoded = decodeEntities(block)
  const imgMatches = decoded.matchAll(
    /<img[^>]+(?:data-original|data-src|src)=["']([^"']+)["']/gi,
  )
  for (const m of imgMatches) {
    const clean = normalizeImageUrl(m[1])
    if (clean) return clean
  }
  return undefined
}

function parseDateYmd(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const trimmed = decodeEntities(raw).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10)
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return undefined
  return parsed.toISOString().slice(0, 10)
}

function extractAttrLink(block: string) {
  const alt = block.match(
    /<link[^>]+rel=["']alternate["'][^>]+href=["']([^"']+)["']/i,
  )
  if (alt?.[1]) return decodeEntities(alt[1]).trim()
  const any = block.match(/<link[^>]+href=["']([^"']+)["']/i)
  if (any?.[1]) return decodeEntities(any[1]).trim()
  return decodeEntities(extractTag(block, 'link')).trim()
}

// ---------- 国内顶级一线信源抓取器 ----------

async function readRssItems(options: {
  url: string
  platform: GlobalSignalPlatform
  moduleId: SignalModuleId
  region?: SignalRegion
  sourceName: string
  defaultMeta: string
  limit: number
}): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(options.url, {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const block of blocks) {
      const title = cleanText(extractTag(block, 'title'), 110)
      const rawLink = decodeEntities(extractTag(block, 'link')).trim()
      const link = rawLink.startsWith('http://')
        ? rawLink.replace('http://', 'https://')
        : rawLink
      if (!title || !/^https?:\/\//i.test(link) || HIRING_OR_SPAM_RE.test(title))
        continue
      const summary = cleanText(
        extractTag(block, 'description') ||
          extractTag(block, 'content:encoded'),
        150,
      )
      const imageUrl = extractImageUrl(block)
      const publishedAt =
        parseDateYmd(
          extractTag(block, 'pubDate') ||
            extractTag(block, 'dc:date') ||
            extractTag(block, 'published'),
        ) ?? capturedAt.slice(0, 10)
      items.push({
        rank: items.length + 1,
        topicId: hashId(options.platform, link),
        moduleId: options.moduleId,
        platform: options.platform,
        region: options.region ?? 'cn',
        sourceName: options.sourceName,
        title,
        summary,
        imageUrl,
        publishedAt,
        sourceUrl: link,
        metaLabel: options.defaultMeta,
        capturedAt,
      })
      if (items.length >= options.limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readAtomItems(options: {
  url: string
  platform: GlobalSignalPlatform
  moduleId: SignalModuleId
  region: SignalRegion
  sourceName: string
  defaultMeta: string
  limit: number
}): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(options.url, {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const entry of entries) {
      const title = cleanText(extractTag(entry, 'title'), 120)
      const link = extractAttrLink(entry)
      if (!title || !/^https?:\/\//i.test(link) || HIRING_OR_SPAM_RE.test(title))
        continue
      const summary = cleanText(
        extractTag(entry, 'summary') || extractTag(entry, 'content'),
        180,
      )
      const imageUrl = extractImageUrl(entry)
      const publishedAt =
        parseDateYmd(
          extractTag(entry, 'published') || extractTag(entry, 'updated'),
        ) ?? capturedAt.slice(0, 10)
      items.push({
        rank: items.length + 1,
        topicId: hashId(options.platform, link),
        moduleId: options.moduleId,
        platform: options.platform,
        region: options.region,
        sourceName: options.sourceName,
        title,
        summary,
        imageUrl,
        publishedAt,
        sourceUrl: link,
        metaLabel: options.defaultMeta,
        capturedAt,
      })
      if (items.length >= options.limit) break
    }
    return items
  } catch {
    return []
  }
}

type JuejinRankResponse = {
  data?: {
    content?: {
      content_id?: string
      title?: string
      brief?: string
      cover_image?: string
    }
    content_counter?: { hot_rank?: number }
  }[]
}

async function readJuejinAiItems(limit = 3): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://api.juejin.cn/content_api/v1/content/article_rank?category_id=6809637773935378440&type=hot',
      {
        next: { revalidate: 3600 },
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const json = (await res.json()) as JuejinRankResponse
    const items: GlobalSignalItem[] = []
    for (const entry of json.data ?? []) {
      const id = entry.content?.content_id?.trim()
      const title = cleanText(entry.content?.title ?? '', 100)
      if (!id || !title) continue
      const brief = cleanText(entry.content?.brief ?? '', 140)
      const hot = entry.content_counter?.hot_rank
      items.push({
        rank: items.length + 1,
        topicId: `juejin-${id}`,
        moduleId: 'ai-research',
        platform: 'juejin',
        region: 'cn',
        sourceName: '掘金 AI',
        title,
        summary:
          brief || '国内一线 AI 工程师热门实战分享，点击查看站内深度解读。',
        imageUrl: normalizeImageUrl(entry.content?.cover_image),
        sourceUrl: `https://juejin.cn/post/${id}`,
        metaLabel: hot ? `热度 ${hot}` : 'AI 工程热门',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type GovCnEntry = {
  title?: string
  description?: string
  link?: string
  pubDate?: string
}

async function readGovCnItems(limit = 3): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://www.gov.cn/pushinfo/v150203/pushinfo.json',
      {
        next: { revalidate: 3600 },
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const list = (await res.json()) as GovCnEntry[]
    const items: GlobalSignalItem[] = []
    for (const entry of list) {
      const title = cleanText(entry.title ?? '', 110)
      const link = (entry.link ?? '').trim()
      if (!title || !/^https?:\/\//i.test(link)) continue
      const summary = cleanText(entry.description ?? '', 140)
      items.push({
        rank: items.length + 1,
        topicId: hashId('govcn', link),
        moduleId: 'official-finance',
        platform: 'govcn',
        region: 'cn',
        sourceName: '中国政府网',
        title,
        summary:
          summary && summary !== title
            ? summary
            : '中国政府网最新发布的官方政策与政务要闻原件，点击查看通俗解读。',
        sourceUrl: link,
        metaLabel: entry.pubDate
          ? `官方发布 · ${entry.pubDate}`
          : '官方政策原件',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type WscnFlowResponse = {
  data?: {
    items?: {
      resource?: {
        id?: number
        title?: string
        content_short?: string
        uri?: string
        image_uri?: string
      }
    }[]
  }
}

async function readWscnItems(limit = 3): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      `https://api-one-wscn.awtmt.com/apiv1/content/information-flow?channel=global&accept=article&limit=${limit + 3}`,
      {
        next: { revalidate: 3600 },
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const json = (await res.json()) as WscnFlowResponse
    const items: GlobalSignalItem[] = []
    for (const row of json.data?.items ?? []) {
      const r = row.resource
      const title = cleanText(r?.title ?? '', 110)
      if (!r?.id || !title) continue
      const link =
        r.uri && /^https?:\/\//i.test(r.uri)
          ? r.uri
          : `https://wallstreetcn.com/articles/${r.id}`
      const summary = cleanText(r.content_short ?? '', 150)
      items.push({
        rank: items.length + 1,
        topicId: `wscn-${r.id}`,
        moduleId: 'official-finance',
        platform: 'wscn',
        region: 'cn',
        sourceName: '华尔街见闻',
        title,
        summary: summary || '华尔街见闻全球宏观与资本市场一线深度要闻。',
        imageUrl: normalizeImageUrl(r.image_uri),
        sourceUrl: link,
        metaLabel: '宏观财经要闻',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type ZhihuDailyResponse = {
  stories?: {
    id?: number
    title?: string
    url?: string
    hint?: string
    images?: string[]
  }[]
}

async function readZhihuDailyItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch('https://news-at.zhihu.com/api/4/news/latest', {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const json = (await res.json()) as ZhihuDailyResponse
    const items: GlobalSignalItem[] = []
    for (const story of json.stories ?? []) {
      const title = cleanText(story.title ?? '', 100)
      if (!story.id || !title) continue
      const link =
        story.url && /^https?:\/\//i.test(story.url)
          ? story.url
          : `https://daily.zhihu.com/story/${story.id}`
      items.push({
        rank: items.length + 1,
        topicId: `zhihu-${story.id}`,
        moduleId: 'fun-commonsense',
        platform: 'zhihu',
        region: 'cn',
        sourceName: '知乎日报',
        title,
        summary: story.hint
          ? `知乎趣味科普与深度问答（${story.hint}），1 分钟涨点真姿势。`
          : '知乎趣味科普与深度问答，1 分钟看懂背后的有趣原理。',
        imageUrl: normalizeImageUrl(story.images?.[0]),
        sourceUrl: link,
        metaLabel: '趣味科普问答',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

// ---------- 海外顶级一手信源抓取器 ----------

type HNStory = {
  id?: number
  title?: string
  url?: string
  score?: number
  descendants?: number
}

async function readHackerNewsItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://hacker-news.firebaseio.com/v0/topstories.json',
      {
        next: { revalidate: 3600 },
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const ids = ((await res.json()) as number[]).slice(0, limit + 4)
    const stories = await Promise.all(
      ids.map(async (id) => {
        try {
          const r = await fetch(
            `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
            {
              next: { revalidate: 3600 },
              headers: { 'User-Agent': USER_AGENT },
              signal: AbortSignal.timeout(5_000),
            },
          )
          if (!r.ok) return null
          return (await r.json()) as HNStory
        } catch {
          return null
        }
      }),
    )

    const items: GlobalSignalItem[] = []
    for (const story of stories) {
      if (!story?.id || !story.title) continue
      const title = cleanText(story.title, 120)
      if (!title) continue
      const sourceUrl =
        story.url && /^https?:\/\//i.test(story.url)
          ? story.url
          : `https://news.ycombinator.com/item?id=${story.id}`
      const host = (() => {
        try {
          return new URL(sourceUrl).hostname.replace(/^www\./, '')
        } catch {
          return 'ycombinator.com'
        }
      })()
      items.push({
        rank: items.length + 1,
        topicId: `hn-${story.id}`,
        moduleId: 'tech-product',
        platform: 'hn',
        region: 'global',
        sourceName: 'Hacker News',
        title,
        summary: `硅谷科技圈一手热议（来源 ${host}），获 ${story.score ?? 0} 赞、${story.descendants ?? 0} 条工程师讨论，点击查看中文深度拆解。`,
        sourceUrl,
        metaLabel: `${story.score ?? 0} 分 · ${story.descendants ?? 0} 评论`,
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readProductHuntItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch('https://www.producthunt.com/feed', {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const entry of entries) {
      const title = cleanText(extractTag(entry, 'title'), 110)
      const link = extractAttrLink(entry)
      if (!title || !/^https?:\/\//i.test(link)) continue
      const rawContent =
        extractTag(entry, 'content') || extractTag(entry, 'summary')
      const tagline = cleanText(
        rawContent.replace(/Discussion\s*\|\s*Link/gi, ''),
        160,
      )
      const fullTitle = tagline
        ? `${title}：${tagline.slice(0, 68)}`
        : title
      items.push({
        rank: items.length + 1,
        topicId: hashId('ph', link),
        moduleId: 'tech-product',
        platform: 'ph',
        region: 'global',
        sourceName: 'Product Hunt',
        title: fullTitle,
        summary:
          tagline ||
          'Product Hunt 今日新上线产品，点击查看中文产品定位与机制拆解。',
        imageUrl: extractImageUrl(entry),
        sourceUrl: link,
        metaLabel: '海外新品首发',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type GitHubSearchResponse = {
  items?: {
    id?: number
    full_name?: string
    html_url?: string
    description?: string
    stargazers_count?: number
    language?: string
    created_at?: string
    pushed_at?: string
  }[]
}

async function readGithubTrendingItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const sinceDate = new Date(Date.now() - 14 * 24 * 60 * 60_000)
      .toISOString()
      .slice(0, 10)
    const url = `https://api.github.com/search/repositories?q=created:>${sinceDate}&sort=stars&order=desc&per_page=${limit + 2}`
    const res = await fetch(url, {
      next: { revalidate: 3600 },
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const data = (await res.json()) as GitHubSearchResponse
    const items: GlobalSignalItem[] = []
    for (const repo of data.items ?? []) {
      if (!repo.id || !repo.full_name || !repo.html_url) continue
      const desc = cleanText(repo.description ?? '', 150)
      const stars = repo.stargazers_count ?? 0
      const starLabel =
        stars >= 1000 ? `${(stars / 1000).toFixed(1)}k Stars` : `${stars} Stars`
      items.push({
        rank: items.length + 1,
        topicId: `gh-${repo.id}`,
        moduleId: 'tech-product',
        platform: 'gh',
        region: 'global',
        sourceName: 'GitHub Trending',
        title: `${repo.full_name}${desc ? `：${desc.slice(0, 60)}` : ''}`,
        summary: desc || `GitHub 近期暴涨开源项目，已收获 ${starLabel}。`,
        imageUrl: `https://opengraph.githubassets.com/1/${repo.full_name}`,
        sourceUrl: repo.html_url,
        metaLabel: [repo.language, starLabel].filter(Boolean).join(' · '),
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type HfDailyPaperEntry = {
  paper?: {
    id?: string
    title?: string
    summary?: string
    upvotes?: number
    ai_summary?: string
  }
  title?: string
  summary?: string
  thumbnail?: string
}

async function readHuggingFacePapers(limit = 3): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      `https://huggingface.co/api/daily_papers?limit=${limit + 2}`,
      {
        next: { revalidate: 3600 },
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const list = (await res.json()) as HfDailyPaperEntry[]
    const items: GlobalSignalItem[] = []
    for (const entry of list) {
      const paperId = entry.paper?.id?.trim()
      const title = cleanText(entry.paper?.title || entry.title || '', 130)
      if (!paperId || !title) continue
      const summary = cleanText(
        entry.paper?.ai_summary || entry.paper?.summary || entry.summary || '',
        200,
      )
      const upvotes = entry.paper?.upvotes ?? 0
      items.push({
        rank: items.length + 1,
        topicId: `hf-${paperId.replace(/[^A-Za-z0-9_.-]/g, '')}`,
        moduleId: 'ai-research',
        platform: 'hf',
        region: 'global',
        sourceName: 'Hugging Face',
        title,
        summary,
        imageUrl:
          normalizeImageUrl(entry.thumbnail) ??
          `https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/${paperId}.png`,
        sourceUrl: `https://huggingface.co/papers/${paperId}`,
        metaLabel:
          upvotes > 0 ? `${upvotes} Upvotes · Daily Paper` : 'Daily Paper',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readArxivAiPapers(limit = 3): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const url = `https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=${limit + 2}`
    const res = await fetch(url, {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const entry of entries) {
      const rawId = extractTag(entry, 'id')
      const arxivIdMatch = rawId.match(/abs\/([0-9]+\.[0-9]+(?:v\d+)?)/i)
      const arxivId = arxivIdMatch?.[1]
      const title = cleanText(extractTag(entry, 'title'), 130)
      if (!arxivId || !title) continue
      const summary = cleanText(extractTag(entry, 'summary'), 200)
      items.push({
        rank: items.length + 1,
        topicId: `arxiv-${arxivId.replace(/[^A-Za-z0-9_.-]/g, '')}`,
        moduleId: 'ai-research',
        platform: 'arxiv',
        region: 'global',
        sourceName: 'arXiv',
        title,
        summary,
        sourceUrl: `https://arxiv.org/abs/${arxivId}`,
        metaLabel: `arXiv:${arxivId} · cs.AI/CL`,
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readOwidItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch('https://ourworldindata.org/atom.xml', {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const entry of entries) {
      const title = cleanText(extractTag(entry, 'title'), 120)
      const link = extractAttrLink(entry)
      if (!title || !/^https?:\/\//i.test(link) || HIRING_OR_SPAM_RE.test(title))
        continue
      const summary = cleanText(
        extractTag(entry, 'summary') || extractTag(entry, 'content'),
        180,
      )
      items.push({
        rank: items.length + 1,
        topicId: hashId('owid', link),
        moduleId: 'official-finance',
        platform: 'owid',
        region: 'global',
        sourceName: 'Our World in Data',
        title,
        summary,
        sourceUrl: link,
        metaLabel: '全球宏观数据研究',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readFredBlogItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch('https://fredblog.stlouisfed.org/feed/', {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const entry of entries) {
      const title = cleanText(extractTag(entry, 'title'), 120)
      const link = decodeEntities(extractTag(entry, 'link')).trim()
      if (!title || !/^https?:\/\//i.test(link)) continue
      const summary = cleanText(extractTag(entry, 'description'), 180)
      items.push({
        rank: items.length + 1,
        topicId: hashId('fred', link),
        moduleId: 'official-finance',
        platform: 'fred',
        region: 'global',
        sourceName: 'FRED 美联储数据',
        title,
        summary,
        sourceUrl: link,
        metaLabel: '美联储圣路易斯官方数据',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readSecEdgarItems(limit = 2): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&count=10&output=atom',
      {
        next: { revalidate: 3600 },
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? []
    const items: GlobalSignalItem[] = []
    const seenTitle = new Set<string>()
    for (const entry of entries) {
      const rawTitle = cleanText(extractTag(entry, 'title'), 120)
      const link = extractAttrLink(entry)
      if (!rawTitle || !/^https?:\/\//i.test(link)) continue
      const companyKey = rawTitle.split('(')[0]?.trim() || rawTitle
      if (seenTitle.has(companyKey)) continue
      seenTitle.add(companyKey)
      const summary = cleanText(extractTag(entry, 'summary'), 150)
      items.push({
        rank: items.length + 1,
        topicId: hashId('sec', link),
        moduleId: 'official-finance',
        platform: 'sec',
        region: 'global',
        sourceName: 'SEC EDGAR',
        title: rawTitle,
        summary:
          summary || '美股上市公司向 SEC 提交的最新 8-K 重大事项公告原件。',
        sourceUrl: link,
        metaLabel: 'SEC 8-K 重大公告',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

async function readGoogleTrendsItems(limit = 6): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch('https://trends.google.com/trending/rss?geo=US', {
      next: { revalidate: 3600 },
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    const entries = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []
    const items: GlobalSignalItem[] = []
    for (const entry of entries) {
      const keyword = cleanText(extractTag(entry, 'title'), 90)
      if (!keyword) continue
      const traffic = cleanText(extractTag(entry, 'ht:approx_traffic'), 24)
      const newsTitle = cleanText(extractTag(entry, 'ht:news_item_title'), 110)
      const newsUrl = decodeEntities(
        extractTag(entry, 'ht:news_item_url'),
      ).trim()
      const newsSource = cleanText(extractTag(entry, 'ht:news_item_source'), 40)
      const sourceUrl = /^https?:\/\//i.test(newsUrl)
        ? newsUrl
        : `https://trends.google.com/trends/explore?q=${encodeURIComponent(keyword)}`
      const displayTitle = newsTitle ? `${keyword}：${newsTitle}` : keyword
      items.push({
        rank: items.length + 1,
        topicId: hashId(
          'gtrend',
          `${keyword.toLowerCase()}-${capturedAt.slice(0, 10)}`,
        ),
        moduleId: 'trend-deepdive',
        platform: 'gtrend',
        region: 'global',
        sourceName: 'Google Trends',
        title: displayTitle,
        summary: [
          traffic ? `搜索量飙升 ${traffic}` : '全球搜索热度飙升',
          newsSource ? `关联报道：${newsSource}` : '',
          newsTitle ? `焦点：${newsTitle}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        sourceUrl,
        metaLabel: [traffic ? `${traffic} 搜索` : '上升趋势', newsSource]
          .filter(Boolean)
          .join(' · '),
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

function interleaveAndReindex(
  cnItems: GlobalSignalItem[],
  globalItems: GlobalSignalItem[],
) {
  const merged: GlobalSignalItem[] = []
  const maxLen = Math.max(cnItems.length, globalItems.length)
  for (let i = 0; i < maxLen; i++) {
    if (cnItems[i]) merged.push(cnItems[i])
    if (globalItems[i]) merged.push(globalItems[i])
  }
  return merged.map((item, idx) => ({ ...item, rank: idx + 1 }))
}

// ---------- 今日热议：去八卦过滤 + 澎湃/头条/百度热搜/中新网国际/BBC中文 ----------

const GOSSIP_OR_NOISE_RE =
  /明星|绯闻|出轨|恋情|官宣结婚|离婚|生娃|孕肚|综艺|热播剧|大结局|剧透|红毯|路透|穿搭|美妆|星座|选秀|塌房|影帝|影后|粉丝|应援|演唱会|春晚彩排|短剧|狗血|CP|磕糖|打卡|绝美|仙境|颜值|素颜|生图|偶遇|女团|男团|爱豆|网红脸|直播带货翻车|花边/i

const HIRING_OR_SPAM_RE =
  /we['’]?re hiring|job opening|hiring:|apply now|join our team|招人啦|招聘|招募|诚聘|运营经理|编辑专员|主仓库镜像|\bmirror\b/i

function isGossipOrNoise(title: string): boolean {
  return GOSSIP_OR_NOISE_RE.test(title) || HIRING_OR_SPAM_RE.test(title)
}

function titleBigrams(title: string): Set<string> {
  const clean = title.replace(/[\s\p{P}\p{S}a-zA-Z0-9]+/gu, '')
  const grams = new Set<string>()
  for (let i = 0; i < clean.length - 1; i++) {
    grams.add(clean.slice(i, i + 2))
  }
  return grams
}

function isDuplicateEvent(a: string, b: string): boolean {
  const ga = titleBigrams(a)
  const gb = titleBigrams(b)
  if (ga.size < 3 || gb.size < 3) return a.slice(0, 8) === b.slice(0, 8)
  let shared = 0
  for (const g of ga) {
    if (gb.has(g)) shared++
  }
  const minSize = Math.min(ga.size, gb.size)
  return shared >= 3 && shared / minSize >= 0.35
}

type ThePaperHotResponse = {
  data?: {
    hotNews?: {
      contId?: string
      name?: string
      pic?: string
      pubTime?: string
      nodeInfo?: { name?: string }
      tagList?: { tag?: string }[]
    }[]
  }
}

async function readThePaperHotItems(limit = 5): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://cache.thepaper.cn/contentapi/wwwIndex/rightSidebar',
      {
        next: { revalidate: 1800 },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const json = (await res.json()) as ThePaperHotResponse
    const items: GlobalSignalItem[] = []
    for (const row of json.data?.hotNews ?? []) {
      const id = row.contId?.trim()
      const title = cleanText(row.name ?? '', 100)
      if (!id || !title || isGossipOrNoise(title)) continue
      const tags = (row.tagList ?? [])
        .map((t) => t.tag)
        .filter(Boolean)
        .slice(0, 3)
        .join(' · ')
      const column = row.nodeInfo?.name?.trim()
      items.push({
        rank: items.length + 1,
        topicId: `thepaper-${id}`,
        moduleId: 'hot-focus',
        platform: 'thepaper',
        region: 'cn',
        sourceName: '澎湃新闻',
        title,
        summary: tags
          ? `澎湃深度热榜（${column ? `${column} · ` : ''}${tags}），点击阅读理性三层拆解。`
          : `澎湃新闻深度热榜${column ? `（${column}）` : ''}，点击阅读来龙去脉与深层分析。`,
        imageUrl: normalizeImageUrl(row.pic),
        sourceUrl: `https://www.thepaper.cn/newsDetail_forward_${id}`,
        metaLabel: column || row.pubTime || '澎湃热榜',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type ToutiaoHotResponse = {
  data?: {
    ClusterIdStr?: string
    Title?: string
    Url?: string
    HotValue?: string
    LabelDesc?: string
    Image?: { url?: string }
  }[]
}

async function readToutiaoHotItems(limit = 5): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc',
      {
        next: { revalidate: 1800 },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const json = (await res.json()) as ToutiaoHotResponse
    const items: GlobalSignalItem[] = []
    for (const row of json.data ?? []) {
      const id = row.ClusterIdStr?.trim()
      const title = cleanText(row.Title ?? '', 100)
      if (!id || !title || isGossipOrNoise(title)) continue
      const hotNum = Number.parseInt(row.HotValue ?? '0', 10)
      const hotLabel =
        hotNum >= 10_000
          ? `${Math.round(hotNum / 10_000)}万热度`
          : row.LabelDesc || '全网热议'
      items.push({
        rank: items.length + 1,
        topicId: `toutiao-${id.slice(-16)}`,
        moduleId: 'hot-focus',
        platform: 'toutiao',
        region: 'cn',
        sourceName: '今日头条热榜',
        title,
        summary: `全网高热聚焦（${hotLabel}），已过滤娱乐八卦，点击查看客观事实与理性三层拆解。`,
        imageUrl: normalizeImageUrl(row.Image?.url),
        sourceUrl: `https://www.toutiao.com/trending/${id}/`,
        metaLabel: hotLabel,
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

type BaiduWiseBoardResponse = {
  data?: {
    cards?: {
      content?: {
        word?: string
        desc?: string
        url?: string
        img?: string
        hotScore?: string
        isTop?: boolean
      }[]
    }[]
  }
}

async function readBaiduHotItems(limit = 4): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const res = await fetch(
      'https://top.baidu.com/api/board?platform=wise&tab=realtime',
      {
        next: { revalidate: 1800 },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        signal: AbortSignal.timeout(7_000),
      },
    )
    if (!res.ok) return []
    const json = (await res.json()) as BaiduWiseBoardResponse
    const rows = json.data?.cards?.[0]?.content ?? []
    const items: GlobalSignalItem[] = []
    for (const row of rows) {
      if (row.isTop) continue
      const title = cleanText(row.word ?? '', 90)
      if (!title || isGossipOrNoise(title)) continue
      const summary = cleanText(row.desc ?? '', 140)
      const link =
        row.url && /^https?:\/\//i.test(row.url)
          ? row.url
          : `https://www.baidu.com/s?wd=${encodeURIComponent(title)}`
      items.push({
        rank: items.length + 1,
        topicId: hashId('bdhot', title),
        moduleId: 'hot-focus',
        platform: 'bdhot',
        region: 'cn',
        sourceName: '百度热搜精选',
        title,
        summary:
          summary ||
          '百度实时热搜高关注话题（已剔除娱乐八卦），点击查看客观背景与理性拆解。',
        imageUrl: normalizeImageUrl(row.img),
        sourceUrl: link,
        metaLabel: '全民热搜精选',
        capturedAt,
      })
      if (items.length >= limit) break
    }
    return items
  } catch {
    return []
  }
}

export async function readHotFocusModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const [thepaper, toutiao, bdhot, chinanews, bbczh] = await Promise.all([
    readThePaperHotItems(5),
    readToutiaoHotItems(5),
    readBaiduHotItems(4),
    readRssItems({
      url: 'https://www.chinanews.com.cn/rss/world.xml',
      platform: 'chinanews',
      moduleId: 'hot-focus',
      region: 'global',
      sourceName: '中新网国际',
      defaultMeta: '国际政经要闻',
      limit: 5,
    }),
    readRssItems({
      url: 'https://feeds.bbci.co.uk/zhongwen/simp/rss.xml',
      platform: 'bbczh',
      moduleId: 'hot-focus',
      region: 'global',
      sourceName: 'BBC 中文',
      defaultMeta: '全球视角观察',
      limit: 3,
    }),
  ])
  // 先把带图的排前面去重，再按原优先级合并，彻底避免同一事件占多个坑位
  const kept: GlobalSignalItem[] = []
  const dedupe = (list: GlobalSignalItem[]) => {
    const out: GlobalSignalItem[] = []
    for (const item of list) {
      if (isGossipOrNoise(item.title)) continue
      if (kept.some((existing) => isDuplicateEvent(existing.title, item.title))) {
        continue
      }
      kept.push(item)
      out.push(item)
    }
    return out
  }

  const cnPool = dedupe([...thepaper, ...toutiao, ...bdhot]).slice(0, 10)
  const globalPool = dedupe([...chinanews, ...bbczh]).slice(0, 6)
  const items = interleaveAndReindex(cnPool, globalPool)
  return {
    moduleId: 'hot-focus',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

export async function readTechProductModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const [sspai, geekpark, qbit, juejin, hn, ph, hf] = await Promise.all([
    readRssItems({
      url: 'https://sspai.com/feed',
      platform: 'sspai',
      moduleId: 'tech-product',
      sourceName: '少数派',
      defaultMeta: '数字产品深评',
      limit: 2,
    }),
    readRssItems({
      url: 'https://www.geekpark.net/rss',
      platform: 'geekpark',
      moduleId: 'tech-product',
      sourceName: '极客公园',
      defaultMeta: '前沿科技报道',
      limit: 2,
    }),
    readRssItems({
      url: 'https://www.qbitai.com/feed',
      platform: 'qbit',
      moduleId: 'tech-product',
      sourceName: '量子位',
      defaultMeta: 'AI 产业一手',
      limit: 2,
    }),
    readJuejinAiItems(2),
    readHackerNewsItems(3),
    readProductHuntItems(2),
    readHuggingFacePapers(3),
  ])
  const items = interleaveAndReindex(
    [...qbit, ...geekpark, ...sspai, ...juejin],
    [...hn, ...ph, ...hf],
  )
  return {
    moduleId: 'tech-product',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

export async function readAiResearchModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const [qbit, juejin, hf, arxiv] = await Promise.all([
    readRssItems({
      url: 'https://www.qbitai.com/feed',
      platform: 'qbit',
      moduleId: 'ai-research',
      sourceName: '量子位',
      defaultMeta: 'AI 产业一手',
      limit: 4,
    }),
    readJuejinAiItems(4),
    readHuggingFacePapers(4),
    readArxivAiPapers(4),
  ])
  const items = interleaveAndReindex([...qbit, ...juejin], [...hf, ...arxiv])
  return {
    moduleId: 'ai-research',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

export async function readOfficialFinanceModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const [wscn, govcn, woshipm, owid, fred] = await Promise.all([
    readWscnItems(4),
    readGovCnItems(2),
    readRssItems({
      url: 'https://www.woshipm.com/feed',
      platform: 'woshipm',
      moduleId: 'official-finance',
      sourceName: '人人都是产品经理',
      defaultMeta: '商业与产品趋势',
      limit: 2,
    }),
    readOwidItems(4),
    readFredBlogItems(4),
  ])
  const items = interleaveAndReindex(
    [...wscn, ...govcn, ...woshipm],
    [...owid, ...fred],
  )
  return {
    moduleId: 'official-finance',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

export async function readTrendDeepdiveModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const [woshipm, gtrend] = await Promise.all([
    readRssItems({
      url: 'https://www.woshipm.com/feed',
      platform: 'woshipm',
      moduleId: 'trend-deepdive',
      sourceName: '人人都是产品经理',
      defaultMeta: '产品与产业趋势',
      limit: 8,
    }),
    readGoogleTrendsItems(8),
  ])
  const items = interleaveAndReindex(woshipm, gtrend)
  return {
    moduleId: 'trend-deepdive',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

export async function readFunCommonsenseModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const [zhihu, ifanr, gcores, quanta, conversation, aeon] = await Promise.all([
    readZhihuDailyItems(3),
    readRssItems({
      url: 'https://www.ifanr.com/feed',
      platform: 'ifanr',
      moduleId: 'fun-commonsense',
      region: 'cn',
      sourceName: '爱范儿',
      defaultMeta: '新消费与奇趣科技',
      limit: 3,
    }),
    readRssItems({
      url: 'https://www.gcores.com/rss',
      platform: 'gcores',
      moduleId: 'fun-commonsense',
      region: 'cn',
      sourceName: '机核',
      defaultMeta: '科幻与文化通识',
      limit: 2,
    }),
    readRssItems({
      url: 'https://www.quantamagazine.org/feed/',
      platform: 'quanta',
      moduleId: 'fun-commonsense',
      region: 'global',
      sourceName: 'Quanta 科普',
      defaultMeta: '顶级科学故事',
      limit: 3,
    }),
    readAtomItems({
      url: 'https://theconversation.com/global/articles.atom',
      platform: 'conversation',
      moduleId: 'fun-commonsense',
      region: 'global',
      sourceName: 'The Conversation',
      defaultMeta: '名校学者通俗科普',
      limit: 3,
    }),
    readRssItems({
      url: 'https://aeon.co/feed.rss',
      platform: 'aeon',
      moduleId: 'fun-commonsense',
      region: 'global',
      sourceName: 'Aeon 思想',
      defaultMeta: '心理与人文脑洞',
      limit: 2,
    }),
  ])
  const items = interleaveAndReindex(
    [...zhihu, ...ifanr, ...gcores],
    [...quanta, ...conversation, ...aeon],
  )
  return {
    moduleId: 'fun-commonsense',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

async function readGithubRepoBatch(options: {
  query: string
  limit: number
  region: SignalRegion
  tagPrefix: string
}): Promise<GlobalSignalItem[]> {
  const capturedAt = new Date().toISOString()
  try {
    const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(options.query)}&sort=stars&order=desc&per_page=${options.limit + 6}`
    const res = await fetch(url, {
      next: { revalidate: 3600 },
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/vnd.github+json',
      },
      signal: AbortSignal.timeout(7_000),
    })
    if (!res.ok) return []
    const data = (await res.json()) as GitHubSearchResponse
    const items: GlobalSignalItem[] = []
    for (const repo of data.items ?? []) {
      if (!repo.id || !repo.full_name || !repo.html_url) continue
      const desc = cleanText(repo.description ?? '', 160)
      if (
        !desc ||
        HIRING_OR_SPAM_RE.test(`${repo.full_name} ${desc}`) ||
        /^awesome-/i.test(repo.full_name.split('/')[1] ?? '')
      ) {
        continue
      }
      const stars = repo.stargazers_count ?? 0
      const starLabel =
        stars >= 1000 ? `${(stars / 1000).toFixed(1)}k Stars` : `${stars} Stars`
      items.push({
        rank: items.length + 1,
        topicId: `gh-${repo.id}`,
        moduleId: 'github-hot',
        platform: 'gh',
        region: options.region,
        sourceName: `GitHub · ${options.tagPrefix}`,
        title: `${repo.full_name}：${desc.slice(0, 68)}`,
        summary: desc,
        imageUrl: `https://opengraph.githubassets.com/1/${repo.full_name}`,
        publishedAt:
          parseDateYmd(repo.pushed_at || repo.created_at) ??
          capturedAt.slice(0, 10),
        sourceUrl: repo.html_url,
        metaLabel: [options.tagPrefix, repo.language, starLabel]
          .filter(Boolean)
          .join(' · '),
        capturedAt,
      })
      if (items.length >= options.limit) break
    }
    return items
  } catch {
    return []
  }
}

export async function readGithubHotModule(): Promise<GlobalModuleResult> {
  const capturedAt = new Date().toISOString()
  const since14d = new Date(Date.now() - 14 * 24 * 60 * 60_000)
    .toISOString()
    .slice(0, 10)
  const since90d = new Date(Date.now() - 90 * 24 * 60 * 60_000)
    .toISOString()
    .slice(0, 10)
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60_000)
    .toISOString()
    .slice(0, 10)

  const [rising, hottest] = await Promise.all([
    readGithubRepoBatch({
      query: `created:>${since14d} stars:>80`,
      limit: 8,
      region: 'cn',
      tagPrefix: '近期暴涨新星',
    }),
    readGithubRepoBatch({
      query: `created:>${since90d} pushed:>${since7d} stars:>1500`,
      limit: 8,
      region: 'global',
      tagPrefix: '当红最火项目',
    }),
  ])

  const seen = new Set<string>()
  const uniqueRising = rising.filter((item) => {
    if (seen.has(item.topicId)) return false
    seen.add(item.topicId)
    return true
  })
  const uniqueHottest = hottest.filter((item) => {
    if (seen.has(item.topicId)) return false
    seen.add(item.topicId)
    return true
  })

  const items = interleaveAndReindex(uniqueRising, uniqueHottest)
  return {
    moduleId: 'github-hot',
    items,
    capturedAt,
    failed: items.length === 0,
  }
}

export async function readAllGlobalSignalModules() {
  const [hotFocus, techProduct, githubHot, officialFinance, funCommonsense] =
    await Promise.all([
      readHotFocusModule(),
      readTechProductModule(),
      readGithubHotModule(),
      readOfficialFinanceModule(),
      readFunCommonsenseModule(),
    ])
  return {
    'hot-focus': hotFocus,
    'tech-product': techProduct,
    'github-hot': githubHot,
    'ai-research': {
      moduleId: 'ai-research' as const,
      items: [],
      capturedAt: techProduct.capturedAt,
      failed: false,
    },
    'official-finance': officialFinance,
    'trend-deepdive': {
      moduleId: 'trend-deepdive' as const,
      items: [],
      capturedAt: officialFinance.capturedAt,
      failed: false,
    },
    'fun-commonsense': funCommonsense,
  } satisfies Record<SignalModuleId, GlobalModuleResult>
}

import type { DouyinDay } from './douyin-daily-board'

const archive = 'https://okdata.online/zh/tools/hot-search/douyin/'
const entities: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

function plain(html: string) {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (escaped, code: string) => {
      if (!code.startsWith('#')) return entities[code] ?? escaped
      const value = code.startsWith('#x')
        ? Number.parseInt(code.slice(2), 16)
        : Number(code.slice(1))
      return value > 0 && value <= 0x10ffff
        ? String.fromCodePoint(value)
        : escaped
    })
    .trim()
}

export class DouyinArchiveError extends Error {
  constructor(
    message: string,
    readonly retryAt?: string,
  ) {
    super(message)
  }
}

export function parseDouyinArchive(date: string, html: string): DouyinDay {
  const heading = plain(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? '')
  const day = /^(\d{4})年(\d{1,2})月(\d{1,2})日抖音热搜榜/.exec(heading)
  const namedDate = day
    ? [day[1], day[2].padStart(2, '0'), day[3].padStart(2, '0')].join('-')
    : undefined
  const sourceTime =
    /北京时间\s*(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s*读取/.exec(html)
  const capturedAt = `${date}T${sourceTime?.[2]}:00+08:00`
  if (
    namedDate !== date ||
    sourceTime?.[1] !== date ||
    !Number.isFinite(Date.parse(capturedAt))
  ) {
    throw new DouyinArchiveError('存档日期或采集时间不符')
  }
  const table = Array.from(
    html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi),
  ).find(([, content]) => {
    const header = /<thead\b[^>]*>([\s\S]*?)<\/thead>/i.exec(content)?.[1] ?? ''
    return (
      [...header.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)]
        .map(([, value]) => plain(value))
        .slice(0, 3)
        .join('|') === '排名|条目|热度'
    )
  })
  const body =
    /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i.exec(table?.[1] ?? '')?.[1] ?? ''
  const rows = Array.from(body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)).slice(
    0,
    10,
  )
  if (rows.length !== 10) throw new DouyinArchiveError('存档前十未齐')
  const trends = rows.map(([, row], index) => {
    const rank = Number(
      plain(
        /<td\b[^>]*class="[^"]*\bbl__rank\b[^"]*"[^>]*>([\s\S]*?)<\/td>/i.exec(
          row,
        )?.[1] ?? '',
      ),
    )
    const name =
      /<th\b[^>]*class="[^"]*\bbl__name\b[^"]*"[^>]*>([\s\S]*?)<\/th>/i.exec(
        row,
      )?.[1] ?? ''
    const link = /<a\b[^>]*\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i.exec(name)
    const title = plain(link?.[2] ?? '')
    const heat =
      /<td\b[^>]*class="[^"]*\bbl__heat\b[^"]*"[^>]*>([\s\S]*?)<\/td>/i.exec(
        row,
      )?.[1]
    const url = URL.canParse(plain(link?.[1] ?? ''))
      ? new URL(plain(link?.[1] ?? ''))
      : undefined
    if (
      rank !== index + 1 ||
      !title ||
      heat === undefined ||
      url?.origin !== 'https://www.douyin.com'
    ) {
      throw new DouyinArchiveError('存档排名或条目格式异常')
    }
    return {
      rank,
      title,
      topicId: `douyin-${date}-${rank}`,
      pinned: plain(heat) === '置顶',
      url: url.href,
    }
  })
  if (new Set(trends.map(({ title }) => title)).size !== 10) {
    throw new DouyinArchiveError('存档前十存在重复条目')
  }
  return { date, capturedAt, source: `${archive}${date}/`, trends }
}

export async function fetchDouyinArchive(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new DouyinArchiveError('存档日期格式无效')
  const response = await fetch(`${archive}${date}/`, {
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
  }).catch(() => {
    throw new DouyinArchiveError('存档请求失败或超时')
  })
  if (!response.ok) {
    const retry = response.headers.get('retry-after')
    const until =
      retry && /^\d+$/.test(retry)
        ? Date.now() + Number(retry) * 1000
        : Date.parse(retry ?? '')
    throw new DouyinArchiveError(
      `存档响应 HTTP ${response.status}`,
      response.status === 429 && Number.isFinite(until)
        ? new Date(until).toISOString()
        : undefined,
    )
  }
  if (!response.headers.get('content-type')?.startsWith('text/html')) {
    throw new DouyinArchiveError('存档响应并非榜单网页')
  }
  const html = await response.text()
  if (html.length > 1_000_000)
    throw new DouyinArchiveError('存档网页超出预期大小')
  return parseDouyinArchive(date, html)
}

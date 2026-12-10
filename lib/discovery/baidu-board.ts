import type { BaiduBoard, BaiduTrend } from './types'

export const baiduBoardUrl = 'https://top.baidu.com/board?tab=realtime'

export function parseBaiduTrends(
  html: string,
  capturedAt: string,
): BaiduTrend[] {
  const pageData = html.match(/<!--s-data:([\s\S]+?)-->/)?.[1]
  const unreadable = '暂时无法识别百度热搜榜的内容，请稍后重试。'
  if (!pageData) throw new Error(unreadable)

  let page: {
    data?: { cards?: { component?: string; content?: unknown[] }[] }
  }
  try {
    page = JSON.parse(pageData)
  } catch {
    throw new Error(unreadable)
  }

  const cards = page?.data?.cards
  if (!Array.isArray(cards)) throw new Error(unreadable)
  const rows = cards.find((card) => card?.component === 'rankList')?.content
  if (!Array.isArray(rows)) throw new Error(unreadable)

  const trends = new Map<number, BaiduTrend>()
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue
    const { index, isTop, word } = row as {
      index?: unknown
      isTop?: unknown
      word?: unknown
    }
    if (
      isTop ||
      typeof index !== 'number' ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= 50 ||
      typeof word !== 'string' ||
      !word.trim()
    )
      continue
    const rank = index + 1
    trends.set(rank, {
      rank,
      title: word.trim(),
      capturedAt,
      boardUrl: baiduBoardUrl,
    })
  }
  if (!trends.size) throw new Error(unreadable)
  return [...trends.values()].sort((a, b) => a.rank - b.rank)
}

export function createBaiduBoardLoader(
  readTrends: () => Promise<BaiduTrend[]>,
  now = Date.now,
  saveTopics?: (trends: BaiduTrend[]) => Promise<void>,
) {
  let board: BaiduBoard = { trends: [], stale: true }
  let refreshAfter = 0
  let pending: Promise<BaiduBoard> | undefined

  async function refresh() {
    try {
      const trends = (await readTrends()).slice(0, 10)
      if (
        trends.length !== 10 ||
        trends.some(({ rank }, index) => rank !== index + 1)
      )
        throw new Error('百度热搜前十缺少名次。')
      await saveTopics?.(trends)
      board = { trends, stale: false }
    } catch {
      board = { trends: board.trends, stale: true }
    }
    // A two-minute client refresh should be able to pick up a newer snapshot.
    refreshAfter = now() + (board.stale ? 15_000 : 90_000)
    return board
  }

  return async function loadBaiduBoard() {
    if (now() < refreshAfter) return board
    pending ??= refresh().finally(() => {
      pending = undefined
    })
    return pending
  }
}

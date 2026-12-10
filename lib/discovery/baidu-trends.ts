import 'server-only'

import { baiduBoardUrl, parseBaiduTrends } from './baidu-board'
import type { BaiduTrend } from './types'

export async function readBaiduTrends(): Promise<BaiduTrend[]> {
  const html = await fetch(baiduBoardUrl, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
  })
    .then((response) => {
      if (!response.ok) throw new Error()
      return response.text()
    })
    .catch(() => {
      throw new Error('暂时连不上百度热搜，请稍后重试。')
    })
  return parseBaiduTrends(html, new Date().toISOString())
}

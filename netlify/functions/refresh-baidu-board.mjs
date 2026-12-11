import { baiduPrewarmToken } from '../../lib/discovery/baidu-refresh-auth.mjs'

// 每日北京时间早 8:00（UTC 00:00）自动触发一次：采集新一期昨日一手日刊 → 批量翻译 → 全量预热 32 篇 → 整期原子发布
export const config = { schedule: '0 0 * * *' }

export default async function refreshBaiduBoard(_request, context) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!secret || !context.site.url)
    throw new Error('Daily edition refresh is not configured')

  const url = new URL('/', context.site.url)
  url.protocol = 'https:'
  await queuePrewarm(url, secret, { board: 'external' })
  return new Response(null, { status: 204 })
}

async function queuePrewarm(url, secret, batch) {
  try {
    const queued = await fetch(
      new URL('/.netlify/functions/prewarm-baidu-briefings-background', url),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knowflow-prewarm': baiduPrewarmToken(secret),
        },
        body: JSON.stringify(batch),
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      },
    )
    if (queued.status !== 202)
      console.warn('Daily edition prewarm was not queued', batch.board, queued.status)
  } catch {
    console.warn('Daily edition prewarm request was interrupted', batch.board)
  }
}

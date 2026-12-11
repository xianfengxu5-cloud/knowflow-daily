import {
  baiduPrewarmToken,
  baiduRefreshToken,
} from '../../lib/discovery/baidu-refresh-auth.mjs'

// 训练营阶段每天北京时间 08:00（UTC 00:00）自动刷新一次，大幅节省 DeepSeek 额度
export const config = { schedule: '0 0 * * *' }

export default async function refreshBaiduBoard(_request, context) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!secret || !context.site.url)
    throw new Error('Baidu board refresh is not configured')

  const url = new URL('/api/trending', context.site.url)
  url.protocol = 'https:'
  await Promise.all([
    refreshBaidu(url, secret),
    queuePrewarm(url, secret, { board: 'douyin' }),
    queuePrewarm(url, secret, { board: 'external' }),
    queuePrewarm(url, secret, { board: 'detail' }),
  ])
  return new Response(null, { status: 204 })
}

async function refreshBaidu(url, secret) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'x-knowflow-refresh': baiduRefreshToken(secret) },
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok)
    throw new Error(`Baidu board refresh failed with HTTP ${response.status}`)
  const { capturedAt } = await response.json()
  console.log('Saved Baidu board snapshot', capturedAt)
  await queuePrewarm(url, secret, { board: 'baidu', capturedAt })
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
        signal: AbortSignal.timeout(5_000),
      },
    )
    if (queued.status !== 202)
      console.warn('Board prewarm was not queued', batch.board, queued.status)
  } catch {
    console.warn('Board prewarm request was interrupted', batch.board)
  }
}

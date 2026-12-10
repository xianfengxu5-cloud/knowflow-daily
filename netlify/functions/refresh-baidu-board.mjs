import {
  baiduPrewarmToken,
  baiduRefreshToken,
} from '../../lib/discovery/baidu-refresh-auth.mjs'

export const config = { schedule: '*/5 * * * *' }

export default async function refreshBaiduBoard(_request, context) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!secret || !context.site.url)
    throw new Error('Baidu board refresh is not configured')

  const url = new URL('/api/trending', context.site.url)
  url.protocol = 'https:'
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
  try {
    const queued = await fetch(
      new URL('/.netlify/functions/prewarm-baidu-briefings-background', url),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-knowflow-prewarm': baiduPrewarmToken(secret),
        },
        body: JSON.stringify({ capturedAt }),
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
      },
    )
    if (queued.status !== 202)
      console.warn('Baidu prewarm was not queued', queued.status)
  } catch {
    console.warn('Baidu prewarm request was interrupted')
  }
  return new Response(null, { status: 204 })
}

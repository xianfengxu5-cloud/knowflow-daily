import { createHmac, timingSafeEqual } from 'node:crypto'

export function baiduRefreshToken(secret) {
  return createHmac('sha256', secret)
    .update('knowflow:baidu-board-refresh:v1')
    .digest('hex')
}

export function baiduPrewarmToken(secret) {
  return createHmac('sha256', secret)
    .update('knowflow:baidu-briefing-prewarm:v1')
    .digest('hex')
}

export function hasBaiduPrewarmToken(request, secret) {
  const token = request.headers.get('x-knowflow-prewarm') ?? ''
  return (
    /^[a-f0-9]{64}$/.test(token) &&
    timingSafeEqual(Buffer.from(token), Buffer.from(baiduPrewarmToken(secret)))
  )
}

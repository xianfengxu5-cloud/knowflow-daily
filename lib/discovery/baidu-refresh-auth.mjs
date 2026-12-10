import { createHmac } from 'node:crypto'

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

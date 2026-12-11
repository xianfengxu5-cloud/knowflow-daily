import { baiduPrewarmToken } from '../lib/discovery/baidu-refresh-auth.mjs'
import prewarmBaiduBriefings from '../netlify/functions/prewarm-baidu-briefings-background.mjs'

const secret = process.env.SUPABASE_SECRET_KEY?.trim()
if (!secret || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error('缺少试选环境配置，请使用项目的 .env.local。')
}

const url = 'https://knowflow-training-camp.netlify.app'
const request = new Request(url, {
  method: 'POST',
  headers: { 'x-knowflow-prewarm': baiduPrewarmToken(secret) },
  body: JSON.stringify({ board: 'featured-trial' }),
})
await prewarmBaiduBriefings(request, { site: { url } })

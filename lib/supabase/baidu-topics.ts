import 'server-only'

import { createHash } from 'node:crypto'
import type { BaiduTrend } from '../discovery/types'
import { createAdminClient } from './admin'
import { createClient } from './server'

export function baiduTopicId(title: string) {
  const normalized = title.normalize('NFKC').trim().replace(/\s+/g, ' ')
  return `baidu-${createHash('sha256').update(normalized).digest('hex').slice(0, 20)}`
}

const calendarDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export async function saveBaiduTopics(trends: BaiduTrend[]) {
  return saveBoardTopics(
    trends.map(({ title, capturedAt }) => ({
      id: baiduTopicId(title),
      title,
      curated_at: calendarDate.format(new Date(capturedAt)),
    })),
  )
}

export async function saveBoardTopics(
  rows: { id: string; title: string; curated_at: string }[],
) {
  const { error } = await createAdminClient()
    .from('hot_topics')
    .upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw new Error('暂时无法保存榜单热点。')
}

export async function readBaiduTopic(
  id: string,
): Promise<{ title: string; boardDate: string } | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hot_topics')
    .select('title, curated_at')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error('暂时无法读取这条热搜。')
  return data ? { title: data.title, boardDate: data.curated_at } : null
}

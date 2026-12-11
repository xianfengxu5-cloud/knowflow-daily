import 'server-only'

import { createHash } from 'node:crypto'
import type { BaiduTrend, LinkedBaiduBoard } from '../discovery/types'
import { createAdminClient } from './admin'
import { readTopicPreviews } from './knowledge-cards'
import { createClient } from './server'

export function baiduTopicId(title: string) {
  const normalized = title.normalize('NFKC').trim().replace(/\s+/g, ' ')
  return `baidu-${createHash('sha256').update(normalized).digest('hex').slice(0, 20)}`
}

export async function saveBaiduBoardSnapshot(trends: BaiduTrend[]) {
  const { error } = await createAdminClient()
    .rpc('save_baidu_board_snapshot', {
      p_captured_at: trends[0].capturedAt,
      p_trends: trends.map((trend) => ({
        ...trend,
        topicId: baiduTopicId(trend.title),
      })),
    })
    .abortSignal(AbortSignal.timeout(5_000))
  if (error) throw new Error('暂时无法保存百度热搜榜单。')
}

export async function readBaiduBoardSnapshot(): Promise<LinkedBaiduBoard> {
  const { data, error } = await createAdminClient()
    .rpc('read_published_baidu_edition')
    .abortSignal(AbortSignal.timeout(3_500))
  if (error) throw new Error('暂时无法读取百度榜单快照。')
  if (!data) return { trends: [], stale: true }
  const trends: LinkedBaiduBoard['trends'] = data.trends
  const previews = await readTopicPreviews(
    trends.map(({ topicId }) => topicId),
  ).catch(() => new Map<string, { summary?: string; sourceCount?: number }>())
  return {
    trends: trends.map((trend) => ({
      ...trend,
      ...previews.get(trend.topicId),
    })),
    stale: Date.now() - Date.parse(data.captured_at) >= 25 * 60 * 60_000,
  }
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

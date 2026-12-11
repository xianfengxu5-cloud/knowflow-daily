import 'server-only'

import type {
  ExternalBoardPlatform,
  ExternalTrendItem,
} from '../discovery/external-boards'
import { createAdminClient } from './admin'
import { createClient } from './server'

export type SavedExternalTopic = {
  id: string
  title: string
  curatedAt: string
  platform: ExternalBoardPlatform
  summary?: string
  sourceUrl: string
  metaLabel?: string
}

export async function saveExternalBoardTopics(items: ExternalTrendItem[]) {
  if (!items.length) return
  const rows = items.map((item) => ({
    id: item.topicId,
    title: item.title,
    video_url: item.sourceUrl,
    curated_at: item.capturedAt.slice(0, 10),
    candidate: {
      platform: item.platform,
      summary: item.summary ?? '',
      sourceUrl: item.sourceUrl,
      metaLabel: item.metaLabel ?? '',
      capturedAt: item.capturedAt,
    },
  }))
  await createAdminClient()
    .from('hot_topics')
    .upsert(rows, { onConflict: 'id' })
    .abortSignal(AbortSignal.timeout(4_000))
}

export async function readExternalTopic(
  id: string,
): Promise<SavedExternalTopic | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('hot_topics')
    .select('id, title, video_url, curated_at, candidate')
    .eq('id', id)
    .maybeSingle()

  if (error || !data) return null
  const candidate = (data.candidate ?? {}) as {
    platform?: ExternalBoardPlatform
    summary?: string
    sourceUrl?: string
    metaLabel?: string
  }
  const platform: ExternalBoardPlatform =
    candidate.platform ??
    (id.startsWith('bili-')
      ? 'bilibili'
      : id.startsWith('juejin-')
        ? 'juejin'
        : id.startsWith('qbit-')
          ? 'qbitai'
          : 'ithome')

  const fallbackUrl =
    platform === 'bilibili'
      ? 'https://www.bilibili.com/v/popular/all'
      : platform === 'juejin'
        ? 'https://juejin.cn/ai'
        : platform === 'qbitai'
          ? 'https://www.qbitai.com/'
          : 'https://www.ithome.com/'

  return {
    id: data.id as string,
    title: data.title as string,
    curatedAt: data.curated_at as string,
    platform,
    summary: candidate.summary?.trim() || undefined,
    sourceUrl:
      candidate.sourceUrl || (data.video_url as string | null) || fallbackUrl,
    metaLabel: candidate.metaLabel?.trim() || undefined,
  }
}

import 'server-only'

import type { SignalTranslation } from '../deepseek/translate-signals'
import type {
  ExternalBoardPlatform,
  ExternalTrendItem,
} from '../discovery/external-boards'
import type { GlobalSignalItem } from '../discovery/global-signals'
import {
  GLOBAL_PLATFORM_META,
  type GlobalSignalPlatform,
  globalPlatformFromTopicId,
} from '../discovery/signal-modules'
import { createAdminClient } from './admin'
import { createClient } from './server'

export type AnyExternalPlatform = ExternalBoardPlatform | GlobalSignalPlatform

export type SavedExternalTopic = {
  id: string
  title: string
  zhTitle?: string
  zhSummary?: string
  curatedAt: string
  platform: AnyExternalPlatform
  summary?: string
  imageUrl?: string
  sourceUrl: string
  metaLabel?: string
}

export async function readSavedExternalTranslations(
  topicIds: string[],
): Promise<Map<string, SignalTranslation>> {
  const result = new Map<string, SignalTranslation>()
  if (!topicIds.length) return result
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('hot_topics')
      .select('id, candidate')
      .in('id', topicIds)
      .abortSignal(AbortSignal.timeout(3_500))
    if (error || !data) return result
    for (const row of data) {
      const candidate = (row.candidate ?? {}) as {
        zhTitle?: string
        zhSummary?: string
      }
      const zhTitle = candidate.zhTitle?.trim()
      if (zhTitle) {
        result.set(row.id as string, {
          zhTitle,
          zhSummary: candidate.zhSummary?.trim() ?? '',
        })
      }
    }
  } catch {
    // 忽略读取异常，降级为实时翻译或原文展示
  }
  return result
}

export async function saveExternalBoardTopics(
  items: (ExternalTrendItem | GlobalSignalItem)[],
  translations?: Map<string, SignalTranslation>,
) {
  if (!items.length) return
  // PostgreSQL upsert 在同一批次出现重复 id 会整批报错，必须按 topicId 去重
  const uniqueItems = Array.from(
    new Map(items.map((item) => [item.topicId, item])).values(),
  )
  const rows = uniqueItems.map((item) => {
    const tr = translations?.get(item.topicId)
    const imageUrl =
      'imageUrl' in item && typeof item.imageUrl === 'string'
        ? item.imageUrl
        : undefined
    return {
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
        ...(imageUrl ? { imageUrl } : {}),
        ...(tr?.zhTitle ? { zhTitle: tr.zhTitle } : {}),
        ...(tr?.zhSummary ? { zhSummary: tr.zhSummary } : {}),
      },
    }
  })
  await createAdminClient()
    .from('hot_topics')
    .upsert(rows, { onConflict: 'id' })
    .abortSignal(AbortSignal.timeout(4_500))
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
    platform?: AnyExternalPlatform
    summary?: string
    zhTitle?: string
    zhSummary?: string
    imageUrl?: string
    sourceUrl?: string
    metaLabel?: string
  }
  const globalPrefix = globalPlatformFromTopicId(id)
  const platform: AnyExternalPlatform =
    candidate.platform ??
    globalPrefix ??
    (id.startsWith('bili-')
      ? 'bilibili'
      : id.startsWith('juejin-')
        ? 'juejin'
        : id.startsWith('qbit-')
          ? 'qbitai'
          : 'ithome')

  const fallbackUrl =
    platform in GLOBAL_PLATFORM_META
      ? GLOBAL_PLATFORM_META[platform as GlobalSignalPlatform].boardUrl
      : platform === 'bilibili'
        ? 'https://www.bilibili.com/v/popular/all'
        : platform === 'juejin'
          ? 'https://juejin.cn/ai'
          : platform === 'qbitai'
            ? 'https://www.qbitai.com/'
            : 'https://www.ithome.com/'

  return {
    id: data.id as string,
    title: data.title as string,
    zhTitle: candidate.zhTitle?.trim() || undefined,
    zhSummary: candidate.zhSummary?.trim() || undefined,
    curatedAt: data.curated_at as string,
    platform,
    summary: candidate.summary?.trim() || undefined,
    imageUrl: candidate.imageUrl?.trim() || undefined,
    sourceUrl:
      candidate.sourceUrl || (data.video_url as string | null) || fallbackUrl,
    metaLabel: candidate.metaLabel?.trim() || undefined,
  }
}

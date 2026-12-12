import 'server-only'

import type { GlobalSignalItem } from '../discovery/global-signals'
import type { SignalModuleId, SignalRegion } from '../discovery/signal-modules'
import { createAdminClient } from './admin'
import { createClient } from './server'

export const DAILY_EDITION_ID = 'edition-global-latest'

export type PublishedSignalItem = {
  rank: number
  topicId: string
  moduleId: SignalModuleId
  region: SignalRegion
  sourceName: string
  title: string
  originalTitle?: string
  summary?: string
  imageUrl?: string
  publishedAt?: string
  sourceUrl: string
  metaLabel?: string
}

export type PublishedDailyEdition = {
  editionDate: string
  capturedAt: string
  publishedAt: string
  modules: Record<SignalModuleId, PublishedSignalItem[]>
}

export async function readPublishedDailyEdition(): Promise<PublishedDailyEdition | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('hot_topics')
      .select('candidate')
      .eq('id', DAILY_EDITION_ID)
      .maybeSingle()
    if (error || !data?.candidate) return null
    const candidate = data.candidate as Partial<PublishedDailyEdition>
    if (
      !candidate.editionDate ||
      !candidate.modules ||
      !Array.isArray(candidate.modules['tech-product'])
    ) {
      return null
    }
    return candidate as PublishedDailyEdition
  } catch {
    return null
  }
}

export async function publishDailyEdition(
  edition: PublishedDailyEdition,
): Promise<void> {
  const { error } = await createAdminClient()
    .from('hot_topics')
    .upsert(
      {
        id: DAILY_EDITION_ID,
        title: `KnowFlow 昨日一手日刊 · ${edition.editionDate}`,
        video_url: 'https://knowflow-daily.xianfengxu5.workers.dev/',
        curated_at: edition.publishedAt.slice(0, 10),
        candidate: edition,
      },
      { onConflict: 'id' },
    )
    .abortSignal(AbortSignal.timeout(5_000))
  if (error) {
    throw new Error(`发布整期日刊失败：${error.message}`)
  }
}

export function buildPublishedItem(
  item: GlobalSignalItem,
  translation?: { zhTitle?: string; zhSummary?: string },
): PublishedSignalItem {
  const zhTitle = translation?.zhTitle?.trim()
  const useChinese = Boolean(zhTitle && zhTitle !== item.title)
  return {
    rank: item.rank,
    topicId: item.topicId,
    moduleId: item.moduleId,
    region: item.region,
    sourceName: item.sourceName,
    title: useChinese && zhTitle ? zhTitle : item.title,
    originalTitle: useChinese ? item.title : undefined,
    summary: translation?.zhSummary?.trim() || item.summary,
    imageUrl: item.imageUrl,
    publishedAt: item.publishedAt ?? item.capturedAt.slice(0, 10),
    sourceUrl: item.sourceUrl,
    metaLabel: item.metaLabel,
  }
}

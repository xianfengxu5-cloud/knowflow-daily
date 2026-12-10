import 'server-only'

import { proposeEvidenceSummary } from '../deepseek/topic-evidence-summary'
import {
  evidencePilotTopicId,
  readCitedEvidenceSummary,
} from '../discovery/topic-evidence-summary'
import { createAdminClient } from './admin'
import { runBriefingStage } from './briefing-stage-cache'
import { readTopicEvidence, type SavedKnowledgeCard } from './knowledge-cards'

const resultTtlMs = 30 * 24 * 60 * 60_000

function scopeFor(topicId: string, saved: SavedKnowledgeCard) {
  return `evidence-summary:v1:${topicId}:${saved.createdAt}:${saved.card.followUpCheckedAt ?? ''}`
}

export async function prepareSavedEvidenceSummary(
  topicId: string,
  topic: { title: string; boardDate: string },
  saved: SavedKnowledgeCard,
  key: string,
) {
  return runBriefingStage(scopeFor(topicId, saved), resultTtlMs, async () => {
    const sources = new Set(saved.card.sources.map(({ id }) => id))
    const evidence = await readTopicEvidence(
      topicId,
      true,
      AbortSignal.timeout(4_000),
    )
    const summary = await proposeEvidenceSummary(
      {
        ...topic,
        overview: (saved.card.reading?.lead ?? saved.card.match[0])?.text,
      },
      evidence.filter(({ source_id }) => sources.has(source_id)),
      key,
    )
    return { evidenceSummary: summary ?? null }
  })
}

export async function readSavedEvidenceSummary(
  topicId: string,
  saved: SavedKnowledgeCard,
) {
  if (topicId !== evidencePilotTopicId) return undefined
  const { data, error } = await createAdminClient()
    .from('briefing_stage_cache')
    .select('result')
    .eq('scope', scopeFor(topicId, saved))
    .gt('expires_at', new Date().toISOString())
    .abortSignal(AbortSignal.timeout(1_000))
    .maybeSingle()
  if (error) return undefined
  const sources = new Set(saved.card.sources.map(({ id }) => id))
  return readCitedEvidenceSummary(data?.result?.evidenceSummary, sources)
}

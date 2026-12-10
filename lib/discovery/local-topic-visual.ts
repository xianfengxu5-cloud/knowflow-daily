import 'server-only'

import { readFile } from 'node:fs/promises'
import type { SavedKnowledgeCard } from '../supabase/knowledge-cards'
import { readCitedEvidenceSummary } from './topic-evidence-summary'
import { isCitedTopicVisual } from './topic-visual'

export async function readLocalTopicPreview(
  topicId: string,
  saved: SavedKnowledgeCard,
) {
  if (process.env.NODE_ENV !== 'development') return undefined
  try {
    const previews = JSON.parse(
      await readFile('.next/knowflow-visual-preview.json', 'utf8'),
    )
    const entry = previews?.[topicId]
    if (entry?.createdAt !== saved.createdAt) return undefined
    const ids = new Set(saved.card.sources.map(({ id }) => id))
    return {
      visual: isCitedTopicVisual(entry.visual, ids) ? entry.visual : undefined,
      evidenceSummary: readCitedEvidenceSummary(entry.evidenceSummary, ids),
    }
  } catch {
    // A failed or missing preview must not interrupt reading the article.
  }
  return undefined
}

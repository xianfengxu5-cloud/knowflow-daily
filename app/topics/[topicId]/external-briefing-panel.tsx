'use client'

import type { SavedKnowledgeCard } from '../../../lib/supabase/knowledge-cards'
import { TopicBriefing } from './topic-briefing'

export function ExternalBriefingPanel({
  topicId,
  topicTitle,
  initialCard,
}: {
  topicId: string
  topicTitle?: string
  initialCard: SavedKnowledgeCard | null | undefined
  isVideo?: boolean
}) {
  const needsPrepare = !initialCard || !initialCard.card.reading
  return (
    <TopicBriefing
      key={topicId}
      topicId={topicId}
      topicTitle={topicTitle}
      initialCard={initialCard}
      autoPrepare={needsPrepare}
      showPreparationStatus={!initialCard}
    />
  )
}

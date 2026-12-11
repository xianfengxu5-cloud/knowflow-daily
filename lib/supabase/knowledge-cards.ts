import 'server-only'

import {
  collectResearchSources,
  type KnowledgeCard,
  type StoryReading,
} from '../deepseek/card'
import type { ResearchGroup } from '../deepseek/research'
import { createAdminClient } from './admin'
import { createClient } from './server'

export type SavedKnowledgeCard = { card: KnowledgeCard; createdAt: string }
export type TopicPreview = {
  question?: string
  summary?: string
  sourceCount?: number
}

export async function readTopicPreviews(
  topicIds: string[],
): Promise<Map<string, TopicPreview>> {
  if (!topicIds.length) return new Map()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('knowledge_cards')
    .select('topic_id, card')
    .in('topic_id', topicIds)
    .abortSignal(AbortSignal.timeout(3_500))
  if (error) throw new Error('暂时无法读取已发布的解读。')
  const previews = new Map<string, TopicPreview>()
  for (const row of data) {
    const card = row.card as KnowledgeCard | null
    const question = card?.reading?.question?.trim() || undefined
    const summary =
      card?.reading?.lead?.text?.trim() ||
      card?.match?.[0]?.text?.trim() ||
      undefined
    const sourceCount =
      Array.isArray(card?.sources) && card.sources.length > 0
        ? card.sources.length
        : undefined
    previews.set(row.topic_id, { question, summary, sourceCount })
  }
  return previews
}

export async function readBriefedTopicIds(topicIds: string[]) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('knowledge_cards')
    .select('topic_id')
    .in('topic_id', topicIds)
    .abortSignal(AbortSignal.timeout(3_500))
  if (error) throw new Error('暂时无法读取已发布的解读。')
  return new Set(data.map(({ topic_id }) => topic_id))
}

export async function readKnowledgeCard(
  topicId: string,
): Promise<SavedKnowledgeCard | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('knowledge_cards')
    .select('card, created_at')
    .eq('topic_id', topicId)
    .maybeSingle()

  if (error) throw new Error('暂时无法读取已保存的卡片，请刷新后重试。')
  return data ? { card: data.card, createdAt: data.created_at } : null
}

export async function saveKnowledgeCard(
  topicId: string,
  card: KnowledgeCard,
  groups: ResearchGroup[],
): Promise<SavedKnowledgeCard> {
  const researchSources = new Map(
    collectResearchSources(groups).map(
      (source) => [source.url, source] as const,
    ),
  )
  const evidence = card.sources.map(({ id, title, url }) => ({
    id,
    title,
    url,
    snippet: researchSources.get(url)?.snippet ?? '',
    body: researchSources.get(url)?.body ?? null,
  }))
  const { data, error } = await createAdminClient().rpc('save_knowledge_card', {
    p_topic_id: topicId,
    p_card: card,
    p_evidence: evidence,
  })

  if (error || !data) throw new Error('卡片没有保存成功，请稍后重试。')
  return { card: data.card, createdAt: data.created_at }
}

export async function saveTopicFollowUp(
  topicId: string,
  previous: SavedKnowledgeCard,
  card: KnowledgeCard,
  evidence: { id: number; title: string; url: string; body: string }[],
): Promise<SavedKnowledgeCard> {
  const { data, error } = await createAdminClient().rpc(
    'save_topic_follow_up',
    {
      p_topic_id: topicId,
      p_created_at: previous.createdAt,
      p_previous_check: previous.card.followUpCheckedAt ?? null,
      p_card: card,
      p_evidence: evidence,
    },
  )
  if (error || !data) throw new Error('本轮核对结果未能保存。')
  return { card: data.card, createdAt: data.created_at }
}

export async function readTopicEvidence(
  topicId: string,
  oldestFirst = false,
  signal?: AbortSignal,
): Promise<{ source_id: number; title: string; body: string }[]> {
  const query = createAdminClient()
    .from('evidence_sources')
    .select('source_id, title, body')
    .eq('topic_id', topicId)
    .not('body', 'is', null)
    .order('source_id', { ascending: oldestFirst })
    .limit(5)
  const { data, error } = await (signal ? query.abortSignal(signal) : query)
  if (error) throw new Error('旧解读的原始资料暂时无法读取。')
  return data ?? []
}

export async function saveStoryReading(
  topicId: string,
  previous: SavedKnowledgeCard,
  reading: StoryReading,
): Promise<SavedKnowledgeCard> {
  const update = createAdminClient()
    .from('knowledge_cards')
    .update({ card: { ...previous.card, reading } })
    .eq('topic_id', topicId)
    .eq('created_at', previous.createdAt)
    .is('card->>reading', null)
  const checkedAt = previous.card.followUpCheckedAt
  const unchanged = checkedAt
    ? update.eq('card->>followUpCheckedAt', checkedAt)
    : update.is('card->>followUpCheckedAt', null)
  const { data, error } = await unchanged
    .select('card, created_at')
    .maybeSingle()
  if (error) throw new Error('暂时无法保存主线解读。')
  return data
    ? { card: data.card, createdAt: data.created_at }
    : ((await readKnowledgeCard(topicId)) ?? previous)
}

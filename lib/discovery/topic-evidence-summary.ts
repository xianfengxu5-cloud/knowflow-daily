import type { CardPoint } from '../deepseek/card'

export const evidencePilotTopicId = 'baidu-bab806f095abc1162811'
export const evidenceKinds = ['report', 'response', 'investigation'] as const
export type EvidenceKind = (typeof evidenceKinds)[number]
export type TopicEvidenceSummary = Partial<Record<EvidenceKind, CardPoint>>

export function readCitedEvidenceSummary(
  value: unknown,
  sourceIds: ReadonlySet<number>,
): TopicEvidenceSummary | undefined {
  if (!value || typeof value !== 'object') return undefined
  const result: TopicEvidenceSummary = {}
  for (const kind of evidenceKinds) {
    const point = (value as Record<string, Partial<CardPoint> | null>)[kind]
    if (
      !point ||
      typeof point.text !== 'string' ||
      !point.text.trim() ||
      point.text.length > 110 ||
      /https?:\/\/|www\./i.test(point.text) ||
      !Array.isArray(point.sources) ||
      point.sources.length !== 1 ||
      !sourceIds.has(point.sources[0])
    )
      continue
    result[kind] = { text: point.text, sources: point.sources }
  }
  return Object.keys(result).length ? result : undefined
}

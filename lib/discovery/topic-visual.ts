export type TopicVisual = {
  title: string
  kind: 'flow' | 'comparison'
  caption: string
  rows: {
    label: string
    steps: string[]
    direction?: 'reverse'
    sources?: number[]
  }[]
  sources: number[]
}

export function isCitedTopicVisual(
  value: unknown,
  allowedSources: ReadonlySet<number>,
): value is TopicVisual {
  if (!value || typeof value !== 'object') return false
  const visual = value as Partial<TopicVisual>
  if (visual.kind !== 'flow' && visual.kind !== 'comparison') return false
  const kind = visual.kind
  const shortText = (text: unknown, limit: number): text is string =>
    typeof text === 'string' &&
    !!text.trim() &&
    text.length <= limit &&
    !/https?:\/\/|www\./i.test(text)
  const citesEvidence = (ids: unknown, maximum: number): ids is number[] =>
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.length <= maximum &&
    ids.every((id) => Number.isInteger(id) && allowedSources.has(id))
  return (
    shortText(visual.title, 38) &&
    shortText(visual.caption, 85) &&
    Array.isArray(visual.rows) &&
    visual.rows.length >= 2 &&
    visual.rows.length <= 4 &&
    citesEvidence(visual.sources, 12) &&
    visual.rows.every(
      (row) =>
        row &&
        row.direction === undefined &&
        shortText(row.label, 34) &&
        Array.isArray(row.steps) &&
        row.steps.length >= 1 &&
        row.steps.length <= (kind === 'comparison' ? 1 : 3) &&
        row.steps.every((step) => shortText(step, 100)) &&
        citesEvidence(row.sources, 3) &&
        row.sources.every((id) => visual.sources?.includes(id)),
    )
  )
}

export type TopicVisual = {
  title: string
  kind: 'flow' | 'comparison'
  caption: string
  rows: { label: string; steps: string[]; direction?: 'reverse' }[]
  sources: number[]
}

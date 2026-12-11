export type CandidateSource = {
  title: string
  url: string
  snippet: string
  publishedAt?: string
}

export type BaiduTrend = {
  rank: number
  title: string
  capturedAt: string
  boardUrl: string
}

export const baiduRefreshMs = 120_000
export const baiduResearchVersion = 2

export function isBaiduFollowUpDue(checkedAt?: string) {
  return !checkedAt || Date.now() - Date.parse(checkedAt) >= 30 * 60_000
}

export type BaiduBoard = {
  trends: BaiduTrend[]
  stale: boolean
}

export type LinkedBaiduBoard = {
  trends: (BaiduTrend & {
    topicId: string
    summary?: string
    sourceCount?: number
  })[]
  stale: boolean
}

export type Candidate = {
  title: string
  category: '体育' | '科技'
  summary: string
  why: string
  takeaway: string
  sources: CandidateSource[]
  video?: CandidateSource
  trend?: BaiduTrend
}

export type CandidateSuggestion = { candidate: Candidate; proof: string }

export function isDiscoveredTopicId(id: string) {
  return /^news-[a-f0-9]{20}$/.test(id)
}

export function isBaiduTopicId(id: string) {
  return /^baidu-[a-f0-9]{20}$/.test(id)
}

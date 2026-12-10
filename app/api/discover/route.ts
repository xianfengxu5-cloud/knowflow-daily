import { unstable_cache } from 'next/cache'
import {
  discoverCandidates,
  verifyCandidate,
} from '../../../lib/discovery/candidates'
import type { CandidateSuggestion } from '../../../lib/discovery/types'
import { selectCandidate } from '../../../lib/supabase/discovered-topics'

const getSuggestions = unstable_cache(
  async () => {
    const key = process.env.DEEPSEEK_API_KEY?.trim()
    if (!key) throw new Error('请先配置 DeepSeek 密钥。')
    return discoverCandidates(key)
  },
  ['knowflow-baidu-candidates-v3'],
  { revalidate: 1800 },
)

let pendingSuggestions: ReturnType<typeof getSuggestions> | undefined

export async function POST() {
  if (process.env.NODE_ENV !== 'development')
    return new Response(null, { status: 404 })
  try {
    pendingSuggestions ??= getSuggestions().finally(() => {
      pendingSuggestions = undefined
    })
    return Response.json({ suggestions: await pendingSuggestions })
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : '暂时没有收到候选热点。',
      },
      { status: 502 },
    )
  }
}

export async function PUT(request: Request) {
  if (process.env.NODE_ENV !== 'development')
    return new Response(null, { status: 404 })
  const key = process.env.DEEPSEEK_API_KEY?.trim()
  const input: Partial<CandidateSuggestion> | null = await request
    .json()
    .catch(() => null)
  if (
    !key ||
    !input?.candidate ||
    typeof input.proof !== 'string' ||
    !verifyCandidate(input.candidate, input.proof, key)
  ) {
    return Response.json(
      { error: '这条候选记录无法验证，请重新查找。' },
      { status: 400 },
    )
  }

  try {
    const id = await selectCandidate(input.candidate)
    return Response.json({ path: `/topics/${id}` })
  } catch {
    return Response.json(
      { error: '选题没有保存成功，请稍后再试。' },
      { status: 503 },
    )
  }
}

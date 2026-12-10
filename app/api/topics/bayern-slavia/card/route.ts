import { generateCard, verifyResearch } from '../../../../../lib/deepseek/card'
import type { ResearchGroup } from '../../../../../lib/deepseek/research'
import {
  readKnowledgeCard,
  saveKnowledgeCard,
} from '../../../../../lib/supabase/knowledge-cards'
import { featuredTopic } from '../../../../featured-topic'

export async function POST(request: Request) {
  try {
    const saved = await readKnowledgeCard(featuredTopic.id)
    if (saved) return Response.json({ saved })
  } catch {
    return Response.json(
      { error: '暂时无法查询数据库，卡片生成未开始。' },
      { status: 503 },
    )
  }

  if (!process.env.SUPABASE_SECRET_KEY?.trim()) {
    return Response.json(
      { error: '本地服务尚未配置 Supabase 服务端密钥，无法保存卡片。' },
      { status: 503 },
    )
  }

  const key = process.env.DEEPSEEK_API_KEY?.trim()
  if (!key)
    return Response.json(
      { error: '本地服务尚未配置 DeepSeek 密钥。' },
      { status: 503 },
    )

  const payload: { groups?: ResearchGroup[]; signature?: string } | null =
    await request.json().catch(() => null)
  if (
    !Array.isArray(payload?.groups) ||
    typeof payload.signature !== 'string' ||
    !verifyResearch(payload.groups, payload.signature, key)
  ) {
    return Response.json(
      { error: '这批资料无法验证，请先在当前页面重新搜索。' },
      { status: 400 },
    )
  }

  let card: Awaited<ReturnType<typeof generateCard>>
  try {
    card = await generateCard(payload.groups, key)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : '卡片生成失败，请稍后重试。'
    return Response.json({ error: message }, { status: 502 })
  }

  try {
    const saved = await saveKnowledgeCard(
      featuredTopic.id,
      card,
      payload.groups,
    )
    return Response.json({ saved })
  } catch {
    return Response.json(
      {
        error:
          'AI 已生成卡片，但数据库没有保存成功。请检查 Supabase 配置后重试。',
      },
      { status: 503 },
    )
  }
}

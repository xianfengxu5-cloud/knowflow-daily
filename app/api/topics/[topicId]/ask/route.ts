import { requestJsonCompletion } from '../../../../../lib/deepseek/json-completion'
import { readKnowledgeCard } from '../../../../../lib/supabase/knowledge-cards'

const answerCache = new Map<string, string>()

export async function POST(
  request: Request,
  { params }: { params: Promise<{ topicId: string }> },
) {
  const { topicId } = await params
  const body = (await request.json().catch(() => null)) as {
    question?: unknown
  } | null
  const question =
    typeof body?.question === 'string' ? body.question.trim().slice(0, 80) : ''

  if (!question) {
    return Response.json({ error: '请先选择一个追问问题。' }, { status: 400 })
  }

  const cacheKey = `${topicId}::${question}`
  const cached = answerCache.get(cacheKey)
  if (cached) {
    return Response.json({ answer: cached, cached: true })
  }

  const saved = await readKnowledgeCard(topicId).catch(() => null)
  if (!saved) {
    return Response.json(
      { error: '这篇文章的资料还在整理中，稍后再来追问。' },
      { status: 404 },
    )
  }

  const key = process.env.DEEPSEEK_API_KEY?.trim()
  if (!key) {
    return Response.json(
      { error: 'AI 追问服务暂未配置，请稍后再试。' },
      { status: 503 },
    )
  }

  try {
    const result = (await requestJsonCompletion(
      key,
      '你是 KnowFlow 的「好奇心追问」知识向导。请基于已核对的文章资料，用“聪明朋友讲明白”的大白话，在 100 到 180 字内直接回答用户的追问。要求：先给直接结论，再用一个生活例子或具体因果讲透；严格以提供的资料和公开常识为界，不要编造未证实的数字；只输出 JSON 对象 {"answer":"你的回答"}。',
      {
        question,
        card: {
          reading: saved.card.reading,
          match: saved.card.match,
          qualification: saved.card.qualification,
          claim: saved.card.claim,
          limits: saved.card.limits,
        },
      },
      450,
      15_000,
    )) as { answer?: unknown } | null

    const answer =
      typeof result?.answer === 'string' ? result.answer.trim() : ''
    if (!answer) {
      return Response.json(
        { error: '暂时没能整理出回答，请换个问题试试。' },
        { status: 502 },
      )
    }

    if (answerCache.size > 300) {
      const oldest = answerCache.keys().next().value
      if (oldest) answerCache.delete(oldest)
    }
    answerCache.set(cacheKey, answer)
    return Response.json({ answer, cached: false })
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : '追问请求失败，请稍后重试。',
      },
      { status: 502 },
    )
  }
}

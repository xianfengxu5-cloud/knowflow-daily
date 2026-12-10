import { checkBaiduFollowUp } from '../../../../../lib/deepseek/baidu-follow-up'
import {
  generateCard,
  planStoryResearch,
  signResearch,
  verifyResearch,
} from '../../../../../lib/deepseek/card'
import {
  fetchBody,
  type ResearchGroup,
  research,
} from '../../../../../lib/deepseek/research'
import {
  openResearch,
  sealResearch,
} from '../../../../../lib/deepseek/research-checkpoint'
import { prepareStoryReading } from '../../../../../lib/deepseek/story-reading'
import { readUefaArticle } from '../../../../../lib/deepseek/uefa-article'
import {
  bayernSnapshotTopicId,
  readDouyinSnapshotTopic,
} from '../../../../../lib/discovery/douyin-snapshot'
import {
  baiduResearchVersion,
  type Candidate,
  isBaiduFollowUpDue,
  isBaiduTopicId,
  isDiscoveredTopicId,
} from '../../../../../lib/discovery/types'
import {
  readBaiduTopic,
  saveBoardTopics,
} from '../../../../../lib/supabase/baidu-topics'
import { readDiscoveredTopic } from '../../../../../lib/supabase/discovered-topics'
import {
  readKnowledgeCard,
  saveKnowledgeCard,
} from '../../../../../lib/supabase/knowledge-cards'
import { bayernBriefingSources } from '../../../../featured-topic'

const preparing = new Map<string, ReturnType<typeof prepareBriefing>>()
type ResearchTopic = Pick<Candidate, 'title'> &
  Partial<Pick<Candidate, 'takeaway' | 'sources'>> & {
    boardDate?: string
    primarySources?: { title: string; url: string }[]
  }

async function getTopicResearch(
  { title, takeaway, sources = [], primarySources = [] }: ResearchTopic,
  key: string,
): Promise<[ResearchGroup, ...ResearchGroup[]]> {
  const subject = title.slice(0, takeaway ? 58 : 95)
  const [official, groups] = await Promise.all([
    Promise.all(
      primarySources.map(async (source) => {
        const verified = await readUefaArticle(source.url)
        return {
          ...source,
          snippet: '',
          ...(verified ? { body: verified } : await fetchBody(source.url, key)),
        }
      }),
    ),
    research(
      [
        {
          title: '原始发布和最新进展',
          query: takeaway ? `${subject} 官方 公告 最新进展` : subject,
        },
        {
          title: '背景资料',
          query: takeaway
            ? `${subject} 背景 影响 ${takeaway.slice(0, 32)}`
            : `${subject} 背景 原始报道`,
        },
        ...(takeaway
          ? []
          : [
              {
                title: '报道与回应',
                query: `${subject} 报道 回应 公众关注 时间线`,
              },
            ]),
      ],
      key,
    ),
  ])
  const known = new Set(
    groups.flatMap((group) => group.sources.map((source) => source.url)),
  )
  const originalSources = sources.filter((source) => !known.has(source.url))
  return [
    { title: '选题时找到的报道', sources: [...official, ...originalSources] },
    ...groups,
  ]
}

async function prepareBriefing(
  topicId: string,
  candidate: ResearchTopic,
  key: string,
  includeReading: boolean,
) {
  const saved = await readKnowledgeCard(topicId)
  const isBaidu = isBaiduTopicId(topicId)
  const isBoardTopic = isBaidu || topicId.startsWith('douyin-')
  if (
    saved &&
    (!isBaidu || saved.card.researchVersion === baiduResearchVersion)
  ) {
    const current =
      isBoardTopic && includeReading
        ? await prepareStoryReading(topicId, candidate, saved, key).catch(
            () => saved,
          )
        : saved
    if (
      isBaidu &&
      candidate.boardDate &&
      isBaiduFollowUpDue(current.card.followUpCheckedAt)
    ) {
      try {
        return await checkBaiduFollowUp(
          topicId,
          { title: candidate.title, boardDate: candidate.boardDate },
          current,
          key,
        )
      } catch (error) {
        if (!saved.card.reading && current.card.reading) return current
        throw error
      }
    }
    return current
  }
  const initial = await getTopicResearch(candidate, key)
  if (isBoardTopic && !includeReading) {
    return { ticket: sealResearch(initial, key, `${topicId}:expand`) }
  }
  const groups = isBoardTopic
    ? await supplementResearch(candidate, initial, key)
    : initial
  const generated = await buildBoardCard(topicId, candidate, groups, key)
  return isBoardTopic && includeReading
    ? prepareStoryReading(topicId, candidate, generated, key).catch(
        () => generated,
      )
    : generated
}

async function supplementResearch(
  { title, boardDate }: ResearchTopic,
  initial: ResearchGroup[],
  key: string,
) {
  const queries = await planStoryResearch(title, initial, key, boardDate)
  const followUp = await research(
    queries.map((query) => ({ title: `补查 · ${query}`, query })),
    key,
    { readPerQuery: 2, previous: initial },
  )
  if (followUp.length && followUp.every(({ error }) => error)) {
    throw new Error('补查资料暂时未完成，可以重试。')
  }
  return [...initial, ...followUp]
}

async function buildBoardCard(
  topicId: string,
  { title, takeaway, boardDate }: ResearchTopic,
  groups: ResearchGroup[],
  key: string,
) {
  const isBaidu = isBaiduTopicId(topicId)
  if (!groups.some(({ sources }) => sources.some(({ body }) => body))) {
    throw new Error('暂时没能读到可用的报道正文，稍后可以重试。')
  }

  const card = await generateCard(groups, key, {
    title,
    takeaway,
    boardDate,
    requireSourceBody: isBaidu || topicId.startsWith('douyin-'),
  })
  return saveKnowledgeCard(
    topicId,
    isBaidu ? { ...card, followUpCheckedAt: new Date().toISOString() } : card,
    groups,
  )
}

async function prepareResponse(
  topicId: string,
  topic: ResearchTopic,
  key: string,
  stream = false,
) {
  const executionId = `${topicId}:${stream}`
  let pending = preparing.get(executionId)
  if (!pending) {
    pending = prepareBriefing(topicId, topic, key, !stream).finally(() => {
      preparing.delete(executionId)
    })
    preparing.set(executionId, pending)
  }
  const result = pending.then(
    (saved) => ('ticket' in saved ? saved : { saved }),
    (error: unknown) => ({
      error: error instanceof Error ? error.message : '暂时无法整理这篇解读。',
    }),
  )
  if (!stream) {
    const payload = await result
    return Response.json(payload, { status: 'error' in payload ? 502 : 200 })
  }

  // JSON permits leading whitespace. Keep the connection active while the AI works.
  const encoder = new TextEncoder()
  const heartbeat = encoder.encode(`${' '.repeat(1024)}\n`)
  let timer: ReturnType<typeof setInterval> | undefined
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(heartbeat)
      timer = setInterval(() => controller.enqueue(heartbeat), 5_000)
      void result.then((payload) => {
        if (timer === undefined) return
        clearInterval(timer)
        timer = undefined
        controller.enqueue(encoder.encode(JSON.stringify(payload)))
        controller.close()
      })
    },
    cancel() {
      clearInterval(timer)
      timer = undefined
    },
  })
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
    },
  })
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ topicId: string; action: string }> },
) {
  const { topicId, action } = await params
  if (
    action !== 'prepare' ||
    (!isBaiduTopicId(topicId) && !readDouyinSnapshotTopic(topicId))
  ) {
    return Response.json({ saved: null }, { status: 404 })
  }
  try {
    return Response.json(
      { saved: await readKnowledgeCard(topicId) },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return Response.json({ saved: null }, { status: 503 })
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ topicId: string; action: string }> },
) {
  const { topicId, action } = await params
  const douyin = topicId.startsWith('douyin-')
    ? readDouyinSnapshotTopic(topicId)
    : undefined
  if (
    (isBaiduTopicId(topicId) || douyin) &&
    ['prepare', 'expand', 'finish', 'reading'].includes(action)
  ) {
    const topic =
      douyin ?? (await readBaiduTopic(topicId).catch(() => undefined))
    if (!topic)
      return Response.json(
        {
          error:
            topic === null ? '没有找到这个热点。' : '暂时无法读取这条热点。',
        },
        { status: topic === null ? 404 : 503 },
      )
    const key = process.env.DEEPSEEK_API_KEY?.trim()
    if (!key || !process.env.SUPABASE_SECRET_KEY?.trim()) {
      return Response.json(
        { error: '热点解读暂未就绪，请稍后重试。' },
        { status: 503 },
      )
    }
    if (douyin && action === 'prepare') {
      try {
        await saveBoardTopics([
          { id: topicId, title: douyin.title, curated_at: douyin.boardDate },
        ])
      } catch {
        return Response.json(
          { error: '暂时无法保存抖音榜单词条。' },
          { status: 503 },
        )
      }
    }
    const candidate =
      topicId === bayernSnapshotTopicId
        ? {
            ...topic,
            takeaway:
              '讲清这场失利如何影响直通和附加赛。用官方赛果、积分和赛制。输球本轮得零积分，3 比 5 对应单场净胜球为负二，严禁把净胜球变化写作丢掉积分。区分已知积分、剩余比赛条件和未确定结果。开赛时间注明北京时间或比赛当地时间。省略未经核实的即时排名、晋级概率、伤病和无关细节。',
            primarySources: bayernBriefingSources,
          }
        : topic
    if (action === 'reading') {
      try {
        const saved = await readKnowledgeCard(topicId)
        return saved
          ? Response.json({
              saved: await prepareStoryReading(topicId, candidate, saved, key),
            })
          : Response.json({ saved: null }, { status: 404 })
      } catch {
        return Response.json({ saved: null }, { status: 502 })
      }
    }
    if (action === 'expand' || action === 'finish') {
      const input: { ticket?: unknown } | null = await request
        .json()
        .catch(() => null)
      const groups = openResearch(input?.ticket, key, `${topicId}:${action}`)
      if (!groups) {
        return Response.json(
          { error: '这次检索已失效，请重试解读。' },
          { status: 400 },
        )
      }
      try {
        if (action === 'expand') {
          const expanded = await supplementResearch(candidate, groups, key)
          return Response.json({
            ticket: sealResearch(expanded, key, `${topicId}:finish`),
          })
        }
        const existing = await readKnowledgeCard(topicId)
        const saved =
          existing &&
          (!isBaiduTopicId(topicId) ||
            existing.card.researchVersion === baiduResearchVersion)
            ? existing
            : await buildBoardCard(topicId, candidate, groups, key)
        return Response.json({ saved })
      } catch (error) {
        return Response.json(
          {
            error:
              error instanceof Error ? error.message : '暂时无法整理这篇解读。',
          },
          { status: 502 },
        )
      }
    }
    return prepareResponse(
      topicId,
      candidate,
      key,
      request.headers.get('X-Knowflow-Stream') === '1',
    )
  }
  if (
    !isDiscoveredTopicId(topicId) ||
    (action !== 'research' &&
      action !== 'card' &&
      (action !== 'prepare' || process.env.NODE_ENV !== 'development'))
  ) {
    return Response.json({ error: '没有找到这个热点或操作。' }, { status: 404 })
  }

  const topic = await readDiscoveredTopic(topicId).catch(() => undefined)
  if (!topic)
    return Response.json(
      {
        error: topic === null ? '没有找到这个热点。' : '暂时无法读取这条热点。',
      },
      { status: topic === null ? 404 : 503 },
    )

  if (action === 'card') {
    try {
      const saved = await readKnowledgeCard(topicId)
      if (saved) return Response.json({ saved })
    } catch {
      return Response.json(
        { error: '暂时无法查询数据库，卡片生成未开始。' },
        { status: 503 },
      )
    }
  }

  const key = process.env.DEEPSEEK_API_KEY?.trim()
  if (!key)
    return Response.json(
      { error: '本地服务尚未配置 DeepSeek 密钥。' },
      { status: 503 },
    )

  const { title, takeaway } = topic.candidate
  if (action === 'research') {
    const [originals, ...groups] = await getTopicResearch(topic.candidate, key)
    if (groups.every((group) => group.error)) {
      return Response.json({ groups }, { status: 502 })
    }
    groups.unshift(originals)
    return Response.json({
      groups,
      signature: signResearch(groups, key, topicId),
    })
  }

  if (!process.env.SUPABASE_SECRET_KEY?.trim())
    return Response.json(
      { error: '本地服务尚未配置 Supabase 服务端密钥，无法保存卡片。' },
      { status: 503 },
    )

  if (action === 'prepare')
    return prepareResponse(topicId, topic.candidate, key)
  const input: { groups?: ResearchGroup[]; signature?: string } | null =
    await request.json().catch(() => null)
  if (
    !Array.isArray(input?.groups) ||
    typeof input.signature !== 'string' ||
    !verifyResearch(input.groups, input.signature, key, topicId)
  ) {
    return Response.json({ error: '请先为这条热点查找资料。' }, { status: 400 })
  }
  try {
    const card = await generateCard(input.groups, key, { title, takeaway })
    return Response.json({
      saved: await saveKnowledgeCard(topicId, card, input.groups),
    })
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : '卡片暂时无法生成并保存，请重试。',
      },
      { status: 502 },
    )
  }
}

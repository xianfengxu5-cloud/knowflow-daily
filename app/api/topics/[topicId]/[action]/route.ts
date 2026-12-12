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
import { hasBaiduPrewarmToken } from '../../../../../lib/discovery/baidu-refresh-auth.mjs'
import {
  bayernSnapshotTopicId,
  readDouyinSnapshotTopic,
  wttSnapshotTopicId,
} from '../../../../../lib/discovery/douyin-snapshot'
import { isExternalBoardTopicId } from '../../../../../lib/discovery/external-boards'
import { isGlobalSignalTopicId } from '../../../../../lib/discovery/signal-modules'
import { evidencePilotTopicId } from '../../../../../lib/discovery/topic-evidence-summary'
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
import {
  briefingIpKey,
  runBriefingStage,
} from '../../../../../lib/supabase/briefing-stage-cache'
import { readDiscoveredTopic } from '../../../../../lib/supabase/discovered-topics'
import { readExternalTopic } from '../../../../../lib/supabase/external-topics'
import {
  readKnowledgeCard,
  type SavedKnowledgeCard,
  saveKnowledgeCard,
} from '../../../../../lib/supabase/knowledge-cards'
import { prepareSavedEvidenceSummary } from '../../../../../lib/supabase/topic-evidence-summaries'
import { prepareSavedKnowledgeCard } from '../../../../../lib/supabase/topic-knowledge-cards'
import { bayernBriefingSources } from '../../../../featured-topic'

const preparing = new Map<string, ReturnType<typeof prepareBriefing>>()
const researchCacheMs = 24 * 60 * 60_000
const fallbackCacheMs = 5 * 60_000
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
  const isEnglishSubject = !/[\u4e00-\u9fff]/.test(subject)
  const snippetHint = sources[0]?.snippet?.slice(0, 48) ?? ''
  const [official, groups] = await Promise.all([
    Promise.all(
      primarySources.map(async (source) => {
        const verified = await readUefaArticle(source.url)
        const fetched = verified
          ? { body: verified }
          : await fetchBody(source.url, key)
        const fallbackSnippet =
          sources.find((item) => item.url === source.url)?.snippet?.trim() ?? ''
        return {
          ...source,
          snippet: fallbackSnippet,
          ...fetched,
          ...(!fetched.body && fallbackSnippet
            ? { body: fallbackSnippet }
            : {}),
        }
      }),
    ),
    research(
      isEnglishSubject
        ? [
            {
              title: 'Official Launch & Primary Coverage',
              query: `"${subject.split(/[：:]/)[0].trim()}" ${snippetHint || subject}`.trim(),
            },
            {
              title: 'Background & Technical Review',
              query: `"${subject.split(/[：:]/)[0].trim()}" review OR github OR producthunt`,
            },
          ]
        : [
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
) {
  const saved = await readKnowledgeCard(topicId)
  return (
    saved ??
    buildBoardCard(
      topicId,
      candidate,
      await getTopicResearch(candidate, key),
      key,
    )
  )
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

async function recoverMissingBodies(groups: ResearchGroup[], key: string) {
  const alternatives = new Map<string, string>()
  for (const { sources } of groups) {
    for (const source of sources) {
      if (source.bodyError) continue
      const { hostname } = new URL(source.url)
      if (!alternatives.has(hostname)) alternatives.set(hostname, source.url)
    }
  }
  const recovered = new Map(
    await Promise.all(
      [...alternatives.values()]
        .slice(0, 3)
        .map(async (url) => [url, await fetchBody(url, key)] as const),
    ),
  )
  return groups.map((group) => ({
    ...group,
    sources: group.sources.map((source) => ({
      ...source,
      ...recovered.get(source.url),
    })),
  }))
}

async function prepareResponse(
  topicId: string,
  topic: ResearchTopic,
  key: string,
) {
  let pending = preparing.get(topicId)
  if (!pending) {
    pending = prepareBriefing(topicId, topic, key).finally(() => {
      preparing.delete(topicId)
    })
    preparing.set(topicId, pending)
  }
  try {
    return Response.json({ saved: await pending })
  } catch (error) {
    return briefingError(error)
  }
}

function briefingError(error: unknown) {
  return Response.json(
    {
      error: error instanceof Error ? error.message : '暂时无法整理这篇解读。',
    },
    { status: 502 },
  )
}

function pendingStage(state: 'pending' | 'limited') {
  return state === 'limited'
    ? Response.json(
        { error: '一分钟内最多开始 5 篇新解读，请稍后再试。' },
        { status: 429, headers: { 'Retry-After': '60' } },
      )
    : Response.json({ pending: true }, { status: 202 })
}

function isCurrentCard(
  topicId: string,
  saved: SavedKnowledgeCard | null,
): saved is SavedKnowledgeCard {
  return (
    !!saved &&
    (!isBaiduTopicId(topicId) ||
      saved.card.researchVersion === baiduResearchVersion)
  )
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ topicId: string; action: string }> },
) {
  const { topicId, action } = await params
  if (
    action !== 'prepare' ||
    (!isBaiduTopicId(topicId) &&
      !readDouyinSnapshotTopic(topicId) &&
      !isExternalBoardTopicId(topicId))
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
  if (action === 'evidence-summary' || action === 'knowledge-card') {
    const isKnowledgeAction = action === 'knowledge-card'
    if (
      topicId !==
      (isKnowledgeAction ? wttSnapshotTopicId : evidencePilotTopicId)
    )
      return new Response(null, { status: 404 })
    const secret = process.env.SUPABASE_SECRET_KEY?.trim()
    if (!secret || !hasBaiduPrewarmToken(request, secret))
      return new Response(null, { status: 401 })
    const key = process.env.DEEPSEEK_API_KEY?.trim()
    if (!key) return new Response(null, { status: 503 })
    try {
      const [topic, saved] = await Promise.all([
        isKnowledgeAction
          ? readDouyinSnapshotTopic(topicId)
          : readBaiduTopic(topicId),
        readKnowledgeCard(topicId),
      ])
      if (!topic || !saved) return new Response(null, { status: 404 })
      const result = isKnowledgeAction
        ? await prepareSavedKnowledgeCard(topicId, topic.title, saved, key)
        : await prepareSavedEvidenceSummary(topicId, topic, saved, key)
      if (result.state !== 'ready') return pendingStage(result.state)
      const available =
        'knowledgeCard' in result.value || !!result.value.evidenceSummary
      return Response.json({ available })
    } catch (error) {
      return briefingError(error)
    }
  }
  const douyin = topicId.startsWith('douyin-')
    ? readDouyinSnapshotTopic(topicId)
    : undefined
  const isExternal = isExternalBoardTopicId(topicId)
  if (
    (isBaiduTopicId(topicId) || douyin || isExternal) &&
    ['prepare', 'expand', 'finish', 'reading'].includes(action)
  ) {
    const external = isExternal
      ? await readExternalTopic(topicId).catch(() => undefined)
      : undefined
    const topic =
      douyin ??
      (isExternal
        ? external
          ? {
              title: external.title,
              boardDate: external.curatedAt,
              ...(isGlobalSignalTopicId(topicId)
                ? {
                    takeaway:
                      '这是来自全球一手信源的前沿情报，请务必全部用通俗易懂的简体中文解读：讲清它到底做了什么/发布了什么核心数据、为什么业内关注、背后涉及的核心概念或机制，以及对普通开发者、产品人或投资研究者的实际启发。专有名词可保留英文并在括号中做通俗解释。',
                    primarySources: [
                      { title: external.title, url: external.sourceUrl },
                    ],
                    sources: external.summary
                      ? [
                          {
                            title: external.title,
                            url: external.sourceUrl,
                            snippet: external.summary,
                          },
                        ]
                      : [],
                  }
                : {}),
            }
          : external
        : await readBaiduTopic(topicId).catch(() => undefined))
    if (!topic)
      return Response.json(
        {
          error:
            topic === null ? '没有找到这个热点。' : '暂时无法读取这条热点。',
        },
        { status: topic === null ? 404 : 503 },
      )
    const key = process.env.DEEPSEEK_API_KEY?.trim()
    const secret = process.env.SUPABASE_SECRET_KEY?.trim()
    if (!key || !secret) {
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
    const scope = `${topicId}:${baiduResearchVersion}`
    try {
      const saved = await readKnowledgeCard(topicId)
      if (action === 'reading') {
        if (!saved) return Response.json({ saved: null }, { status: 404 })
        if (saved.card.reading) return Response.json({ saved })
        const result = await runBriefingStage(
          `${scope}:reading:${saved.createdAt}`,
          fallbackCacheMs,
          () =>
            prepareStoryReading(topicId, candidate, saved, key).catch(
              (error: unknown) => {
                console.warn('主线整理已降级', {
                  topicId,
                  reason: error instanceof Error ? error.message : 'unknown',
                })
                return saved
              },
            ),
        ).catch(() => null)
        return Response.json({
          saved: result?.state === 'ready' ? result.value : saved,
        })
      }

      if (action === 'prepare') {
        if (isCurrentCard(topicId, saved)) {
          if (
            isBaiduTopicId(topicId) &&
            candidate.boardDate &&
            isBaiduFollowUpDue(saved.card.followUpCheckedAt)
          ) {
            const followUpTopic = {
              title: candidate.title,
              boardDate: candidate.boardDate,
            }
            const result = await runBriefingStage(
              `${scope}:updates:${saved.card.followUpCheckedAt ?? saved.createdAt}`,
              fallbackCacheMs,
              () =>
                checkBaiduFollowUp(topicId, followUpTopic, saved, key).catch(
                  () => saved,
                ),
            ).catch(() => null)
            return Response.json({
              saved: result?.state === 'ready' ? result.value : saved,
            })
          }
          return Response.json({ saved })
        }
        const result = await runBriefingStage(
          `${scope}:prepare`,
          researchCacheMs,
          async () => {
            const initial = await getTopicResearch(candidate, key)
            if (initial.every((group) => !group.sources.length)) {
              throw new Error('暂时没有找到可核对的报道，稍后可以重试。')
            }
            return initial
          },
          hasBaiduPrewarmToken(request, secret)
            ? undefined
            : briefingIpKey(request, key),
        )
        return result.state === 'ready'
          ? Response.json({
              ticket: sealResearch(result.value, key, `${topicId}:expand`),
            })
          : pendingStage(result.state)
      }

      const input: { ticket?: unknown } | null = await request
        .json()
        .catch(() => null)
      const groups = openResearch(input?.ticket, key, `${topicId}:${action}`)
      if (!groups) {
        return Response.json(
          { error: '这次检索凭据已失效，重试会读取仍可用的检索进度。' },
          { status: 400 },
        )
      }
      if (isCurrentCard(topicId, saved)) return Response.json({ saved })
      if (action === 'expand') {
        const result = await runBriefingStage(
          `${scope}:expand`,
          researchCacheMs,
          () => supplementResearch(candidate, groups, key),
        )
        return result.state === 'ready'
          ? Response.json({
              ticket: sealResearch(result.value, key, `${topicId}:finish`),
            })
          : pendingStage(result.state)
      }
      const hasBody = groups.some(({ sources }) =>
        sources.some(({ body }) => body),
      )
      const result = await runBriefingStage(
        `${scope}:finish`,
        hasBody ? researchCacheMs : fallbackCacheMs,
        async () => {
          const material = hasBody
            ? groups
            : await recoverMissingBodies(groups, key)
          if (
            !material.some(({ sources }) => sources.some(({ body }) => body))
          ) {
            return {
              error:
                '找到了相关链接，但暂时读不到可核对的报道正文。可以稍后重试。',
            }
          }
          return buildBoardCard(topicId, candidate, material, key)
        },
      )
      if (result.state !== 'ready') return pendingStage(result.state)
      return 'error' in result.value
        ? Response.json(result.value, { status: 422 })
        : Response.json({ saved: result.value })
    } catch (error) {
      return briefingError(error)
    }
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

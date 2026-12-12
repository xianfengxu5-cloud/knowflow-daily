import { timingSafeEqual } from 'node:crypto'
import {
  needsChineseTranslation,
  type SignalTranslation,
  translateSignalBatch,
} from '../../../../lib/deepseek/translate-signals'
import { baiduRefreshToken } from '../../../../lib/discovery/baidu-refresh-auth.mjs'
import { readAllGlobalSignalModules } from '../../../../lib/discovery/global-signals'
import {
  buildPublishedItem,
  type PublishedDailyEdition,
  publishDailyEdition,
} from '../../../../lib/supabase/daily-edition'
import {
  readSavedExternalTranslations,
  saveExternalBoardTopics,
} from '../../../../lib/supabase/external-topics'

const editionDateInBeijing = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
})

function formatTodayEdition() {
  return editionDateInBeijing.format(new Date())
}

export async function POST(request: Request) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  const token = request.headers.get('x-knowflow-refresh') ?? ''
  if (
    !secret ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(baiduRefreshToken(secret)))
  ) {
    return new Response(null, { status: 401 })
  }

  const body = (await request.json().catch(() => null)) as {
    action?: 'stage' | 'publish'
    edition?: PublishedDailyEdition
  } | null

  if (body?.action === 'publish' && body.edition) {
    await publishDailyEdition({
      ...body.edition,
      publishedAt: new Date().toISOString(),
    })
    return Response.json({
      published: true,
      editionDate: body.edition.editionDate,
    })
  }

  const modules = await readAllGlobalSignalModules()
  const items = [
    ...modules['hot-focus'].items,
    ...modules['tech-product'].items,
    ...modules['github-hot'].items,
    ...modules['official-finance'].items,
    ...modules['fun-commonsense'].items,
  ]

  let allTranslations = new Map<string, SignalTranslation>()
  if (items.length > 0) {
    const saved = await readSavedExternalTranslations(
      items.map(({ topicId }) => topicId),
    )
    const missing = items.filter(
      (item) =>
        (item.region === 'global' || item.platform === 'gh') &&
        !saved.has(item.topicId) &&
        needsChineseTranslation(item.title, item.summary ?? ''),
    )
    const fresh =
      missing.length > 0
        ? await translateSignalBatch(missing)
        : new Map<string, SignalTranslation>()
    allTranslations = new Map<string, SignalTranslation>([...saved, ...fresh])
    await saveExternalBoardTopics(items, allTranslations)
  }

  const nowIso = new Date().toISOString()
  const edition: PublishedDailyEdition = {
    editionDate: formatTodayEdition(),
    capturedAt: nowIso,
    publishedAt: nowIso,
    modules: {
      'hot-focus': modules['hot-focus'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'tech-product': modules['tech-product'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'github-hot': modules['github-hot'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'ai-research': [],
      'official-finance': modules['official-finance'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
      'trend-deepdive': [],
      'fun-commonsense': modules['fun-commonsense'].items.map((item) =>
        buildPublishedItem(item, allTranslations.get(item.topicId)),
      ),
    },
  }

  return Response.json({
    topicIds: items.map(({ topicId }) => topicId),
    edition,
    counts: {
      hotFocus: modules['hot-focus'].items.length,
      techProduct: modules['tech-product'].items.length,
      githubHot: modules['github-hot'].items.length,
      officialFinance: modules['official-finance'].items.length,
      funCommonsense: modules['fun-commonsense'].items.length,
    },
  })
}

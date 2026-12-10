import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { createClient } from '@supabase/supabase-js'

// Share the production TypeScript implementation in the standalone Node script.
registerHooks({
  resolve(specifier, context, next) {
    if (
      [
        '../discovery/topic-visual',
        '../discovery/topic-evidence-summary',
        '../discovery/types',
        './card',
      ].includes(specifier)
    )
      return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
})

const { proposeTopicVisual } = await import('../lib/deepseek/topic-visual.ts')
const { proposeEvidenceSummary } = await import(
  '../lib/deepseek/topic-evidence-summary.ts'
)
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, DEEPSEEK_API_KEY } =
  process.env
if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SECRET_KEY || !DEEPSEEK_API_KEY)
  throw new Error('缺少运行环境配置，请使用项目的 .env.local。')

const args = process.argv.slice(2)
const evidenceMode = args.includes('--evidence')
const topicIds = [...new Set(args.filter((value) => value !== '--evidence'))]
if (!topicIds.length) throw new Error('请传入至少一个已发布的热点 ID。')
const supabase = createClient(
  NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SECRET_KEY.trim(),
  { auth: { persistSession: false, autoRefreshToken: false } },
)
const [
  { data: topics, error: topicsError },
  { data: cards, error: cardsError },
] = await Promise.all([
  supabase.from('hot_topics').select('id,title,curated_at').in('id', topicIds),
  supabase
    .from('knowledge_cards')
    .select('topic_id,created_at,card')
    .in('topic_id', topicIds),
])
if (topicsError || cardsError) throw new Error('暂时无法读取已发布的热点。')

const previewFile = '.next/knowflow-visual-preview.json'
const previousPreviews = await readFile(previewFile, 'utf8')
  .then(JSON.parse)
  .catch(() => null)
const previews =
  previousPreviews &&
  typeof previousPreviews === 'object' &&
  !Array.isArray(previousPreviews)
    ? previousPreviews
    : {}
for (const topicId of topicIds) {
  const topic = topics.find(({ id }) => id === topicId)
  const saved = cards.find(({ topic_id }) => topic_id === topicId)
  if (!topic || !saved) {
    delete previews[topicId]
    console.warn(topicId, '没有已保存的正文，跳过预览。')
    continue
  }
  const entry =
    previews[topicId]?.createdAt === saved.created_at
      ? previews[topicId]
      : { createdAt: saved.created_at }
  previews[topicId] = entry
  delete entry[evidenceMode ? 'evidenceSummary' : 'visual']
  try {
    const { data: evidence, error } = await supabase
      .from('evidence_sources')
      .select('source_id,title,body')
      .eq('topic_id', topicId)
      .not('body', 'is', null)
      .order('source_id')
      .limit(12)
    if (error) throw new Error('暂时无法读取引用正文')
    if (evidenceMode) {
      const ids = new Set(saved.card.sources.map(({ id }) => id))
      const evidenceSummary = await proposeEvidenceSummary(
        {
          title: topic.title,
          boardDate: topic.curated_at,
          overview: (saved.card.reading?.lead ?? saved.card.match[0])?.text,
        },
        evidence.filter(({ source_id }) => ids.has(source_id)),
        DEEPSEEK_API_KEY.trim(),
      )
      if (evidenceSummary) entry.evidenceSummary = evidenceSummary
      console.log(JSON.stringify({ topicId, evidenceSummary }))
      continue
    }
    const { visual, reason } = await proposeTopicVisual(
      topic.title,
      saved.card,
      evidence,
      DEEPSEEK_API_KEY.trim(),
    )
    if (visual) entry.visual = visual
    console.log(JSON.stringify({ topicId, title: topic.title, reason, visual }))
  } catch (error) {
    console.warn(topicId, error.message, '正文照常展示。')
  }
}
await mkdir('.next', { recursive: true })
const temporaryFile = `${previewFile}.${process.pid}.tmp`
await writeFile(temporaryFile, JSON.stringify(previews), 'utf8')
await rename(temporaryFile, previewFile)

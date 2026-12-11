import { setTimeout } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import {
  baiduPrewarmToken,
  baiduRefreshToken,
  hasBaiduPrewarmToken,
} from '../../lib/discovery/baidu-refresh-auth.mjs'
import {
  douyinTopics,
  wttSnapshotTopicId,
} from '../../lib/discovery/douyin-snapshot.ts'
import { evidencePilotTopicId } from '../../lib/discovery/topic-evidence-summary.ts'

export const config = { background: true, method: 'POST' }

async function runStep(origin, headers, topicId, action, ticket, deadline) {
  const url = new URL(`/api/topics/${topicId}/${action}`, origin)
  for (let poll = 0; poll < 12; poll++) {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: ticket ? JSON.stringify({ ticket }) : undefined,
      redirect: 'error',
      signal: AbortSignal.any([deadline, AbortSignal.timeout(55_000)]),
    })
    if (response.status === 202 || response.status === 429) {
      await setTimeout(3_000, undefined, { signal: deadline })
      continue
    }
    if (!response.ok) {
      const failure = await response.json().catch(() => null)
      throw new Error(
        `${action} returned HTTP ${response.status}${failure?.error ? `: ${failure.error}` : ''}`,
      )
    }
    return response.json()
  }
  throw new Error(`${action} did not complete during this batch`)
}

async function prewarmTopic(origin, headers, topicId) {
  const deadline = AbortSignal.timeout(180_000)
  let result = await runStep(
    origin,
    headers,
    topicId,
    'prepare',
    undefined,
    deadline,
  )
  if (result.ticket)
    result = await runStep(
      origin,
      headers,
      topicId,
      'expand',
      result.ticket,
      deadline,
    )
  if (result.ticket)
    result = await runStep(
      origin,
      headers,
      topicId,
      'finish',
      result.ticket,
      deadline,
    )
  if (!result.saved) throw new Error('No briefing was saved')
  if (!result.saved.card.reading)
    await runStep(origin, headers, topicId, 'reading', undefined, deadline)
}

export default async function prewarmBaiduBriefings(request, context) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (
    !secret ||
    !dbUrl ||
    !context.site.url ||
    !hasBaiduPrewarmToken(request, secret)
  )
    return
  const input = await request.json().catch(() => null)
  const origin = new URL(context.site.url)
  origin.protocol = 'https:'
  if (input?.board === 'douyin') {
    await prepareDouyinSnapshot(origin, dbUrl, secret)
    return
  }
  if (input?.board === 'external') {
    await prepareExternalBoards(origin, dbUrl, secret)
    return
  }
  if (input?.board === 'detail') {
    const headers = { 'x-knowflow-prewarm': baiduPrewarmToken(secret) }
    await Promise.all([
      checkDetailPreview(
        origin,
        headers,
        evidencePilotTopicId,
        'evidence-summary',
      ),
      checkDetailPreview(origin, headers, wttSnapshotTopicId, 'knowledge-card'),
    ])
    return
  }
  const capturedAt = input?.capturedAt
  if (
    typeof capturedAt !== 'string' ||
    !Number.isFinite(Date.parse(capturedAt))
  )
    return

  await prepareBaiduEdition(origin, dbUrl, secret, capturedAt)
}

async function checkDetailPreview(origin, headers, topicId, action) {
  const result = await runStep(
    origin,
    headers,
    topicId,
    action,
    undefined,
    AbortSignal.timeout(50_000),
  )
  console.log('Detail enrichment checked', topicId, action, result.available)
}

async function prepareDouyinSnapshot(origin, dbUrl, secret) {
  const admin = createClient(dbUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const topicIds = douyinTopics.map(({ topicId }) => topicId)
  const { data, error } = await admin
    .from('knowledge_cards')
    .select('topic_id')
    .in('topic_id', topicIds)
  if (error) throw new Error('Could not check saved Douyin briefings')
  const saved = new Set(data.map(({ topic_id }) => topic_id))
  const missing = topicIds.filter((id) => !saved.has(id))
  if (missing.length) await prepareTopics(origin, secret, missing)
}

async function prepareExternalBoards(origin, dbUrl, secret) {
  const refreshUrl = new URL('/api/external-boards/refresh', origin)
  const response = await fetch(refreshUrl, {
    method: 'POST',
    headers: { 'x-knowflow-refresh': baiduRefreshToken(secret) },
    redirect: 'error',
    signal: AbortSignal.timeout(25_000),
  })
  if (!response.ok) {
    throw new Error(
      `External board refresh failed with HTTP ${response.status}`,
    )
  }
  const { topicIds = [] } = await response.json()
  // 分级预热：外部平台只自动预热「AI 前沿热讯」（量子位 + 掘金），B站与 IT之家改为按需生成并永久缓存
  const priorityIds = topicIds.filter(
    (id) => id.startsWith('qbit-') || id.startsWith('juejin-'),
  )
  if (!priorityIds.length) return

  const admin = createClient(dbUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await admin
    .from('knowledge_cards')
    .select('topic_id')
    .in('topic_id', priorityIds)
    .not('card->reading', 'is', null)
  if (error) throw new Error('Could not check saved external briefings')
  const saved = new Set(data.map(({ topic_id }) => topic_id))
  const missing = priorityIds.filter((id) => !saved.has(id))
  console.log('External boards prewarm (AI priority only)', {
    total: priorityIds.length,
    missing: missing.length,
  })
  if (missing.length) await prepareTopics(origin, secret, missing)
}

export async function prepareBaiduEdition(origin, dbUrl, secret, capturedAt) {
  const admin = createClient(dbUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: edition, error } = await admin.rpc(
    'claim_baidu_reading_edition',
    {
      p_captured_at: capturedAt,
    },
  )
  if (error) throw new Error('Could not claim Baidu reading edition')
  if (!edition) return

  await prepareTopics(origin, secret, edition.topics)
  const { data: published, error: finishError } = await admin.rpc(
    'finish_baidu_reading_edition',
    {
      p_captured_at: capturedAt,
      p_lease: edition.lease,
    },
  )
  if (finishError) throw new Error('Could not finish Baidu reading edition')
  console.log(
    'Baidu reading edition',
    capturedAt,
    published ? 'published' : 'incomplete',
  )
}

async function prepareTopics(origin, secret, topicIds) {
  const headers = {
    'Content-Type': 'application/json',
    'x-knowflow-prewarm': baiduPrewarmToken(secret),
  }
  const topics = topicIds.values()
  async function prepareNextTopics() {
    for (const topicId of topics) {
      try {
        await prewarmTopic(origin, headers, topicId)
        console.log('Board briefing available', topicId)
      } catch (error) {
        console.warn(
          'Board briefing prewarm incomplete',
          topicId,
          error.message,
        )
      }
    }
  }
  await Promise.all(Array.from({ length: 3 }, prepareNextTopics))
}

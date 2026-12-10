import { timingSafeEqual } from 'node:crypto'
import { setTimeout } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import { baiduPrewarmToken } from '../../lib/discovery/baidu-refresh-auth.mjs'

export const config = { background: true, method: 'POST' }

async function runStep(origin, topicId, action, ticket, deadline) {
  const url = new URL(`/api/topics/${topicId}/${action}`, origin)
  for (let poll = 0; poll < 12; poll++) {
    const response = await fetch(url, {
      method: 'POST',
      headers: ticket ? { 'Content-Type': 'application/json' } : undefined,
      body: ticket ? JSON.stringify({ ticket }) : undefined,
      redirect: 'error',
      signal: AbortSignal.any([deadline, AbortSignal.timeout(55_000)]),
    })
    if (response.status === 202) {
      await setTimeout(3_000, undefined, { signal: deadline })
      continue
    }
    if (!response.ok)
      throw new Error(`${action} returned HTTP ${response.status}`)
    return response.json()
  }
  throw new Error(`${action} did not complete during this batch`)
}

async function prewarmTopic(origin, topicId) {
  const deadline = AbortSignal.timeout(180_000)
  const existing = await fetch(
    new URL(`/api/topics/${topicId}/prepare`, origin),
    {
      signal: AbortSignal.any([deadline, AbortSignal.timeout(8_000)]),
    },
  )
  if (!existing.ok)
    throw new Error(`saved check returned HTTP ${existing.status}`)
  if ((await existing.json()).saved) return
  let result = await runStep(origin, topicId, 'prepare', undefined, deadline)
  if (result.ticket)
    result = await runStep(origin, topicId, 'expand', result.ticket, deadline)
  if (result.ticket)
    result = await runStep(origin, topicId, 'finish', result.ticket, deadline)
  if (!result.saved) throw new Error('No briefing was saved')
  if (!result.saved.card.reading)
    await runStep(origin, topicId, 'reading', undefined, deadline)
}

export default async function prewarmBaiduBriefings(request, context) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const token = request.headers.get('x-knowflow-prewarm') ?? ''
  if (
    !secret ||
    !dbUrl ||
    !context.site.url ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(baiduPrewarmToken(secret)))
  )
    return
  const input = await request.json().catch(() => null)
  const capturedAt = input?.capturedAt
  if (
    typeof capturedAt !== 'string' ||
    !Number.isFinite(Date.parse(capturedAt))
  )
    return

  const origin = new URL(context.site.url)
  origin.protocol = 'https:'
  const admin = createClient(dbUrl, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: topics, error } = await admin.rpc('reserve_baidu_prewarm', {
    p_snapshot_at: capturedAt,
  })
  if (error) throw new Error('Could not reserve Baidu prewarm batch')
  await Promise.all(
    topics.map(async (topicId) => {
      try {
        await prewarmTopic(origin, topicId)
        console.log('Baidu briefing available', topicId)
      } catch (error) {
        console.warn(
          'Baidu briefing prewarm incomplete',
          topicId,
          error.message,
        )
      } finally {
        const { error: finishError } = await admin
          .from('baidu_briefing_prewarm')
          .update({ finished_at: new Date().toISOString() })
          .eq('topic_id', topicId)
          .eq('snapshot_at', capturedAt)
        if (finishError)
          console.warn('Could not mark Baidu prewarm complete', topicId)
      }
    }),
  )
}

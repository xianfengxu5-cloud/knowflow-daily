import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import {
  baiduPrewarmToken,
  baiduRefreshToken,
} from '../lib/discovery/baidu-refresh-auth.mjs'

function loadEnv() {
  const envPath = resolve(process.cwd(), '.env.local')
  const raw = readFileSync(envPath, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    const value = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '')
    if (!process.env[key]) process.env[key] = value
  }
}

loadEnv()

const origin = process.env.KNOWFLOW_ORIGIN || 'http://localhost:3000'
const secret = process.env.SUPABASE_SECRET_KEY?.trim()
const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const scope = process.argv[2] || 'ai'

if (!secret || !dbUrl) {
  console.error('Missing SUPABASE_SECRET_KEY or NEXT_PUBLIC_SUPABASE_URL')
  process.exit(1)
}

async function runStep(headers, topicId, action, ticket, deadline) {
  const url = new URL(`/api/topics/${topicId}/${action}`, origin)
  for (let poll = 0; poll < 16; poll++) {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: ticket ? JSON.stringify({ ticket }) : undefined,
      signal: AbortSignal.any([deadline, AbortSignal.timeout(55_000)]),
    })
    if (response.status === 202 || response.status === 429) {
      await setTimeout(3_000, undefined, { signal: deadline })
      continue
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(
        `${action} HTTP ${response.status}${body?.error ? `: ${body.error}` : ''}`,
      )
    }
    return response.json()
  }
  throw new Error(`${action} timed out polling`)
}

async function prewarmOne(headers, topicId) {
  const deadline = AbortSignal.timeout(180_000)
  let result = await runStep(headers, topicId, 'prepare', undefined, deadline)
  if (result.ticket) {
    result = await runStep(headers, topicId, 'expand', result.ticket, deadline)
  }
  if (result.ticket) {
    result = await runStep(headers, topicId, 'finish', result.ticket, deadline)
  }
  if (!result.saved) throw new Error('No briefing saved')
  if (!result.saved.card.reading) {
    await runStep(headers, topicId, 'reading', undefined, deadline)
  }
}

const refreshRes = await fetch(
  new URL('/api/external-boards/refresh', origin),
  {
    method: 'POST',
    headers: { 'x-knowflow-refresh': baiduRefreshToken(secret) },
    signal: AbortSignal.timeout(25_000),
  },
)
if (!refreshRes.ok) {
  console.error('Refresh failed:', refreshRes.status)
  process.exit(1)
}
const { topicIds = [] } = await refreshRes.json()
const filteredIds = topicIds.filter((id) => {
  if (scope === 'ai') return id.startsWith('qbit-') || id.startsWith('juejin-')
  if (scope === 'bili') return id.startsWith('bili-')
  if (scope === 'ithome') return id.startsWith('ithome-')
  return true
})

const admin = createClient(dbUrl, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const { data: existing, error } = await admin
  .from('knowledge_cards')
  .select('topic_id')
  .in('topic_id', filteredIds)
  .not('card->reading', 'is', null)

if (error) {
  console.error('DB check failed:', error.message)
  process.exit(1)
}

const saved = new Set(existing.map((row) => row.topic_id))
const missing = filteredIds.filter((id) => !saved.has(id))
console.log(
  `Scope=${scope}: total=${filteredIds.length}, alreadyReady=${saved.size}, toPrewarm=${missing.length}`,
)

if (missing.length === 0) {
  console.log('All topics already prewarmed!')
  process.exit(0)
}

const headers = {
  'Content-Type': 'application/json',
  'x-knowflow-prewarm': baiduPrewarmToken(secret),
}
const queue = missing.values()
let ok = 0
let fail = 0

async function worker() {
  for (const topicId of queue) {
    try {
      await prewarmOne(headers, topicId)
      ok++
      console.log(`READY [${ok}/${missing.length}] ${topicId}`)
    } catch (err) {
      fail++
      console.warn(`FAIL ${topicId}: ${err.message}`)
    }
  }
}

await Promise.all(Array.from({ length: 3 }, worker))
console.log(`Done: ready=${ok}, failed=${fail}`)

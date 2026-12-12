import { existsSync, readFileSync } from 'node:fs'
import { setTimeout } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import {
  baiduPrewarmToken,
  baiduRefreshToken,
} from '../lib/discovery/baidu-refresh-auth.mjs'

if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim()
  }
}

const origin = process.argv[2] || 'https://knowflowdaily.top'
const secret = process.env.SUPABASE_SECRET_KEY?.trim()
const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
if (!secret || !dbUrl) throw new Error('Missing SUPABASE_SECRET_KEY or URL')

const refreshHeaders = {
  'Content-Type': 'application/json',
  'x-knowflow-refresh': baiduRefreshToken(secret),
}
const prewarmHeaders = {
  'Content-Type': 'application/json',
  'x-knowflow-prewarm': baiduPrewarmToken(secret),
}

async function runStep(topicId, action, ticket) {
  const url = `${origin}/api/topics/${encodeURIComponent(topicId)}/${action}`
  for (let poll = 0; poll < 16; poll++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: prewarmHeaders,
      body: ticket ? JSON.stringify({ ticket }) : undefined,
      signal: AbortSignal.timeout(60_000),
    })
    if (res.status === 202 || res.status === 429) {
      await setTimeout(3_000)
      continue
    }
    if (!res.ok) {
      const err = await res.json().catch(() => null)
      throw new Error(`${action} HTTP ${res.status}: ${err?.error ?? ''}`)
    }
    return res.json()
  }
  throw new Error(`${action} timeout`)
}

async function prewarmOne(topicId) {
  let result = await runStep(topicId, 'prepare')
  if (result.ticket) result = await runStep(topicId, 'expand', result.ticket)
  if (result.ticket) result = await runStep(topicId, 'finish', result.ticket)
  if (!result.saved) throw new Error('No briefing saved')
  if (!result.saved.card?.reading) {
    await runStep(topicId, 'reading')
  }
}

console.log(
  '1/3 Staging daily edition (fetching 4 modules + batch translating)...',
)
const stageRes = await fetch(`${origin}/api/external-boards/refresh`, {
  method: 'POST',
  headers: refreshHeaders,
  body: JSON.stringify({ action: 'stage' }),
  signal: AbortSignal.timeout(60_000),
})
if (!stageRes.ok) {
  throw new Error(`Stage failed: HTTP ${stageRes.status}`)
}
const { topicIds, edition, counts } = await stageRes.json()
console.log(
  'Staged edition:',
  edition.editionDate,
  counts,
  'total:',
  topicIds.length,
)

const priorityIds = Object.values(edition.modules).flatMap((list) =>
  list.slice(0, 6).map((item) => item.topicId),
)

const admin = createClient(dbUrl, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const { data: existingRows } = await admin
  .from('knowledge_cards')
  .select('topic_id')
  .in('topic_id', priorityIds)
  .not('card->reading', 'is', null)

const alreadyReady = new Set((existingRows ?? []).map((r) => r.topic_id))
const missing = priorityIds.filter((id) => !alreadyReady.has(id))
console.log(
  `2/3 Tiered prewarm (top 6 per module): ${missing.length}/${priorityIds.length} missing (already ready: ${alreadyReady.size}, total edition items: ${topicIds.length})`,
)

let done = 0
let failed = 0
const queue = [...missing]

async function worker() {
  while (queue.length > 0) {
    const id = queue.shift()
    if (!id) break
    try {
      await prewarmOne(id)
      done++
      console.log(`  [OK ${done}/${missing.length}] ${id}`)
    } catch (err) {
      failed++
      console.warn(`  [FAIL] ${id}: ${err.message}`)
    }
  }
}

await Promise.all(Array.from({ length: 4 }, worker))
console.log(
  `Prewarm summary: ok=${done}, failed=${failed}, totalReady=${alreadyReady.size + done}/${topicIds.length}`,
)

console.log('3/3 Publishing daily edition atomically...')
const pubRes = await fetch(`${origin}/api/external-boards/refresh`, {
  method: 'POST',
  headers: refreshHeaders,
  body: JSON.stringify({ action: 'publish', edition }),
  signal: AbortSignal.timeout(15_000),
})
if (!pubRes.ok) {
  throw new Error(`Publish failed: HTTP ${pubRes.status}`)
}
console.log('Published!', await pubRes.json())

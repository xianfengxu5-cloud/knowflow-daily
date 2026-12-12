import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Load .env.local when running locally
const envPath = resolve(process.cwd(), '.env.local')
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
    }
  }
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY
const EDITION_ID = 'edition-global-latest'

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Missing SUPABASE env vars')
  process.exit(1)
}

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
}

function normalizeImageUrl(raw, baseUrl) {
  if (!raw) return undefined
  let url = raw
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .trim()
  if (url.startsWith('//')) url = `https:${url}`
  if (url.startsWith('/') && baseUrl) {
    try {
      url = new URL(url, baseUrl).href
    } catch {
      return undefined
    }
  }
  if (url.startsWith('http://')) url = url.replace(/^http:\/\//i, 'https://')
  if (!/^https:\/\//i.test(url)) return undefined
  if (
    /1x1|spacer|pixel|feedburner|doubleclick|gravatar|emoji|twemoji|\/avatar\/|\.svg(\?|$)|logo.*\.(png|jpg)/i.test(
      url,
    )
  ) {
    return undefined
  }
  return url
}

async function fetchOgImage(item) {
  if (item.imageUrl) return item.imageUrl
  const url = item.sourceUrl
  if (!url) return undefined

  // Fast deterministic official CDN thumbnails
  if (item.topicId.startsWith('gh-')) {
    const m = url.match(/github\.com\/([^/]+\/[^/?#]+)/i)
    if (m?.[1]) return `https://opengraph.githubassets.com/1/${m[1]}`
  }
  if (item.topicId.startsWith('hf-')) {
    const paperId = item.topicId.replace(/^hf-/, '')
    return `https://cdn-thumbnails.huggingface.co/social-thumbnails/papers/${paperId}.png`
  }

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(4500),
    })
    if (!res.ok) return undefined
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('html')) return undefined
    const text = (await res.text()).slice(0, 60_000)

    const patterns = [
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
    ]
    for (const re of patterns) {
      const m = text.match(re)
      if (m?.[1]) {
        const clean = normalizeImageUrl(m[1], res.url || url)
        if (clean) return clean
      }
    }
    return undefined
  } catch {
    return undefined
  }
}

async function main() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/hot_topics?id=eq.${EDITION_ID}&select=candidate`,
    { headers },
  )
  const rows = await res.json()
  const edition = rows?.[0]?.candidate
  if (!edition?.modules) {
    console.error('No published edition found')
    process.exit(1)
  }

  const allItems = Object.values(edition.modules).flat()
  console.log(
    `Found ${allItems.length} items in published edition. Fetching og:image...`,
  )

  // Process in batches of 12
  let found = 0
  const imageMap = new Map()
  for (let i = 0; i < allItems.length; i += 12) {
    const batch = allItems.slice(i, i + 12)
    await Promise.all(
      batch.map(async (item) => {
        const img = await fetchOgImage(item)
        if (img) {
          item.imageUrl = img
          imageMap.set(item.topicId, img)
          found++
        }
      }),
    )
  }
  console.log(
    `Resolved authentic cover images for ${found}/${allItems.length} items.`,
  )

  // 1. Update published edition snapshot
  const upEdition = await fetch(
    `${SUPABASE_URL}/rest/v1/hot_topics?id=eq.${EDITION_ID}`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ candidate: edition }),
    },
  )
  if (!upEdition.ok) {
    throw new Error(`Failed updating edition: ${await upEdition.text()}`)
  }

  // 2. Update individual hot_topics rows
  const ids = [...imageMap.keys()]
  if (ids.length > 0) {
    const existingRes = await fetch(
      `${SUPABASE_URL}/rest/v1/hot_topics?id=in.(${ids.map((id) => encodeURIComponent(id)).join(',')})&select=id,candidate`,
      { headers },
    )
    const existingRows = await existingRes.json()
    let updatedRows = 0
    for (let i = 0; i < existingRows.length; i += 15) {
      const chunk = existingRows.slice(i, i + 15)
      await Promise.all(
        chunk.map(async (row) => {
          const img = imageMap.get(row.id)
          if (!img) return
          const nextCandidate = { ...(row.candidate || {}), imageUrl: img }
          const r = await fetch(
            `${SUPABASE_URL}/rest/v1/hot_topics?id=eq.${encodeURIComponent(row.id)}`,
            {
              method: 'PATCH',
              headers,
              body: JSON.stringify({ candidate: nextCandidate }),
            },
          )
          if (r.ok) updatedRows++
        }),
      )
    }
    console.log(
      `Updated ${updatedRows} individual hot_topics rows with imageUrl.`,
    )
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

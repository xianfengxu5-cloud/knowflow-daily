import 'server-only'

type ResearchQuestion = {
  title: string
  query: string
}

export type Source = {
  title: string
  url: string
  snippet: string
  publishedAt?: string
  body?: string
  bodyError?: string
}

export type ResearchGroup = {
  title: string
  sources: Source[]
  error?: string
}

const baseUrl = 'https://api.deepseek.com/v1/tools/'

async function callTool(
  tool: 'search' | 'fetch',
  key: string,
  input: Record<string, string | number>,
): Promise<unknown> {
  const step = tool === 'search' ? '搜索' : '获取网页正文'
  const response = await fetch(`${baseUrl}${tool}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  }).catch(() => {
    throw new Error(`${step}请求未完成，请稍后重试。`)
  })

  if (response.ok) {
    return response.json().catch(() => {
      throw new Error(`${step}服务返回的数据无法读取。`)
    })
  }

  switch (response.status) {
    case 401:
      throw new Error('DeepSeek 密钥未通过验证，请检查本地配置。')
    case 402:
      throw new Error('DeepSeek 账户余额不足。')
    case 429:
      throw new Error(`${step}请求太频繁，请稍后重试。`)
    case 404:
      throw new Error(`${step}未获得可用内容。`)
    default:
      throw new Error(`${step}服务返回错误（${response.status}）。`)
  }
}

function text(value: unknown, limit: number) {
  if (typeof value !== 'string') return ''
  const cleaned = value.trim()
  return cleaned.length > limit ? `${cleaned.slice(0, limit)}…` : cleaned
}

function parseSource(value: unknown): Source | undefined {
  if (typeof value !== 'object' || value === null || !('url' in value)) return
  if (typeof value.url !== 'string') return

  const url = URL.parse(value.url)
  if (
    !url ||
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password
  )
    return
  url.hash = ''

  return {
    title: ('title' in value && text(value.title, 200)) || url.hostname,
    url: url.href,
    publishedAt:
      typeof value === 'object' &&
      'date' in value &&
      typeof value.date === 'string'
        ? value.date
        : undefined,
    snippet:
      ('snippet' in value && text(value.snippet, 320)) ||
      ('summary' in value && text(value.summary, 320)) ||
      '',
  }
}

export async function searchQuestion(
  question: ResearchQuestion,
  key: string,
  count = 3,
): Promise<ResearchGroup> {
  try {
    const data = await callTool('search', key, {
      query: question.query,
      count,
    })
    if (
      typeof data !== 'object' ||
      !data ||
      !('results' in data) ||
      !Array.isArray(data.results)
    ) {
      throw new Error('搜索服务没有返回可识别的结果列表。')
    }

    const sources = new Map<string, Source>()
    for (const item of data.results.slice(0, count)) {
      const source = parseSource(item)
      if (source && !sources.has(source.url)) sources.set(source.url, source)
    }

    return { title: question.title, sources: [...sources.values()] }
  } catch (error) {
    return {
      title: question.title,
      sources: [],
      error: error instanceof Error ? error.message : '搜索失败，请稍后重试。',
    }
  }
}

export async function fetchBody(
  url: string,
  key: string,
): Promise<Pick<Source, 'body' | 'bodyError'>> {
  try {
    const data = await callTool('fetch', key, { url })
    const body =
      typeof data === 'object' && data !== null && 'content' in data
        ? text(data.content, 4_000)
        : ''
    return body ? { body } : { bodyError: '网页没有返回可用正文。' }
  } catch (error) {
    return {
      bodyError: error instanceof Error ? error.message : '网页正文获取失败。',
    }
  }
}

export async function research(
  questions: ResearchQuestion[],
  key: string,
  options: { readPerQuery?: number; previous?: ResearchGroup[] } = {},
): Promise<ResearchGroup[]> {
  const groups = await Promise.all(
    questions.map((question) => searchQuestion(question, key)),
  )
  const previousBodies = new Map(
    options.previous?.flatMap(({ sources }) =>
      sources
        .filter(({ body }) => body)
        .map(({ url, body }) => [url, { body }] as const),
    ),
  )
  const urlsToRead = new Set(
    groups.flatMap(({ sources }) =>
      sources
        .filter(({ url }) => !previousBodies.has(url))
        .slice(0, options.readPerQuery ?? 1)
        .map(({ url }) => url),
    ),
  )
  const bodies = new Map(
    await Promise.all(
      [...urlsToRead].map(
        async (url) => [url, await fetchBody(url, key)] as const,
      ),
    ),
  )

  return groups.map((group) => ({
    ...group,
    sources: group.sources.map((source) => ({
      ...source,
      ...(bodies.get(source.url) ?? previousBodies.get(source.url)),
    })),
  }))
}

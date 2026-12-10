import 'server-only'

export async function readUefaArticle(url: string) {
  if (!url.startsWith('https://www.uefa.com/uefachampionsleague/news/'))
    return undefined
  try {
    const response = await fetch(url, {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(6_000),
    })
    if (!response.ok) return undefined

    const html = await response.text()
    const article = html.match(/<article\b[^>]*>([\s\S]+?)<\/article>/i)?.[1]
    return article
      ?.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4_000)
  } catch {
    return undefined
  }
}

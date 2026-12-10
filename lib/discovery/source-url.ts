const httpsSources = new Set([
  'pc.dongqiudi.com',
  'www.eeo.com.cn',
  'www.ppsport.com',
])

export function preferredSourceUrl(source: string) {
  if (!source.startsWith('http://')) return source
  const url = new URL(source)
  if (!httpsSources.has(url.host)) return source
  url.protocol = 'https:'
  return url.href
}

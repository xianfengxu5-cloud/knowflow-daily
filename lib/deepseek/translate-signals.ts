import 'server-only'

import { requestJsonCompletion } from './json-completion'

export type SignalTranslation = {
  zhTitle: string
  zhSummary: string
}

type TranslatableItem = {
  topicId: string
  sourceName: string
  title: string
  summary?: string
}

const inflightBatches = new Map<
  string,
  Promise<Map<string, SignalTranslation>>
>()

const TRADITIONAL_CHAR_RE =
  /[說後華間夾傷敵東車發國經學點網體業書馬龍護資洩軌際會時進對與為這來關電開長問動實處現無從進]/u

export function needsChineseTranslation(title: string, summary = '') {
  const hasCjkInTitle = /[\u4e00-\u9fff]/.test(title)
  const asciiTitle = title.replace(/[^A-Za-z0-9]/g, '').length
  const titleNeeds =
    !hasCjkInTitle ||
    asciiTitle / Math.max(title.length, 1) > 0.55 ||
    TRADITIONAL_CHAR_RE.test(title)

  const hasCjkInSummary = /[\u4e00-\u9fff]/.test(summary)
  const asciiSummary = summary.replace(/[^A-Za-z0-9]/g, '').length
  const summaryNeeds =
    summary.length > 0 &&
    (!hasCjkInSummary ||
      asciiSummary / Math.max(summary.length, 1) > 0.55 ||
      TRADITIONAL_CHAR_RE.test(summary))

  return titleNeeds || summaryNeeds
}

export async function translateSignalBatch(
  items: TranslatableItem[],
): Promise<Map<string, SignalTranslation>> {
  const key = process.env.DEEPSEEK_API_KEY?.trim()
  if (!key || items.length === 0) return new Map()

  const chunkSize = 22
  const chunks: TranslatableItem[][] = []
  for (let i = 0; i < Math.min(items.length, 48); i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize))
  }

  const maps = await Promise.all(
    chunks.map((chunk) => translateSingleChunk(chunk, key)),
  )
  const merged = new Map<string, SignalTranslation>()
  for (const m of maps) {
    for (const [id, tr] of m) merged.set(id, tr)
  }
  return merged
}

async function translateSingleChunk(
  batch: TranslatableItem[],
  key: string,
): Promise<Map<string, SignalTranslation>> {
  const batchKey = batch
    .map((item) => item.topicId)
    .sort()
    .join(',')

  const existing = inflightBatches.get(batchKey)
  if (existing) return existing

  const task = (async () => {
    const result = new Map<string, SignalTranslation>()
    try {
      const payload = batch.map((item) => ({
        id: item.topicId,
        source: item.sourceName,
        title: item.title.slice(0, 140),
        summary: (item.summary ?? '').slice(0, 200),
      }))

      const raw = (await requestJsonCompletion(
        key,
        [
          '你是类似“混知”风格的零基础科普编辑，读者是完全不懂 AI、编程、金融或政治的普通大学生和年轻职场人。',
          '输入是海外一手情报数组（id, source, title, summary）。请只输出 JSON 对象：{"items":[{"id":"原id","zhTitle":"大白话中文标题","zhSummary":"大白话中文导读"}]}。',
          '铁律：',
          '1. zhTitle（14-32字）：彻底“去黑话、说人话”！严禁照字面直译学术/技术术语（绝不要出现“前馈式”“高斯”“无头引擎”“模态对齐”这类让人头晕的词）。用普通人秒懂的生活说法讲清“它干了啥/为啥火/跟我们有啥关系”。例子：把“Feed-Forward Gaussian Avatar Stylization”改写成“AI 给 3D 头像秒换画风：不用重新捏脸，拨个开关就行”。',
          '2. zhSummary（24-46字）：用聊天口吻一句话说清核心亮点或生活类比，让外行一看就觉得“原来这么有意思，我想点开看看”。不要带链接。',
          '3. 严格保留原 id，每条都要输出，不要遗漏。',
        ].join('\n'),
        { items: payload },
        2800,
        25_000,
      )) as {
        items?: { id?: unknown; zhTitle?: unknown; zhSummary?: unknown }[]
      } | null

      for (const entry of raw?.items ?? []) {
        if (typeof entry?.id !== 'string') continue
        const zhTitle =
          typeof entry.zhTitle === 'string' ? entry.zhTitle.trim() : ''
        const zhSummary =
          typeof entry.zhSummary === 'string' ? entry.zhSummary.trim() : ''
        if (zhTitle && zhTitle.length <= 80) {
          result.set(entry.id, {
            zhTitle,
            zhSummary: zhSummary.slice(0, 120),
          })
        }
      }
    } catch {
      // 翻译服务偶发超时或限流时静默降级，保证首页正常打开
    }
    return result
  })().finally(() => {
    inflightBatches.delete(batchKey)
  })

  inflightBatches.set(batchKey, task)
  return task
}

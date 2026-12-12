import {
  GLOBAL_PLATFORM_META,
  globalPlatformFromTopicId,
} from './signal-modules'

export const topicDomains = [
  '科技·产品风向',
  'AI·学术一手',
  '官方·财经数据',
  '趋势·深挖工具',
  '趣味通识',
] as const

export type TopicDomain = (typeof topicDomains)[number]
export type DomainFilter = '全部' | TopicDomain

export const domainFilters: readonly DomainFilter[] = ['全部', ...topicDomains]

const moduleToDomain = {
  'hot-focus': '官方·财经数据',
  'tech-product': '科技·产品风向',
  'github-hot': '科技·产品风向',
  'ai-research': 'AI·学术一手',
  'official-finance': '官方·财经数据',
  'trend-deepdive': '趋势·深挖工具',
  'fun-commonsense': '趣味通识',
} as const satisfies Record<string, TopicDomain>

const domainKeywords: Record<TopicDomain, string[]> = {
  AI·学术一手: [
    'ai',
    'llm',
    'gpt',
    'claude',
    'gemini',
    'deepseek',
    'qwen',
    'llama',
    'transformer',
    'diffusion',
    'agent',
    'benchmark',
    'dataset',
    'arxiv',
    'paper',
    'hugging face',
    'model',
    'neural',
    'reasoning',
    'rlhf',
    'multimodal',
    '人工智能',
    '大模型',
    '论文',
    '算法',
    '算力',
    '具身智能',
    '机器人',
    '开源模型',
    '智谱',
    'kimi',
    'openai',
    'anthropic',
  ],
  科技·产品风向: [
    'github',
    'hacker news',
    'product hunt',
    'yc',
    'startup',
    'open source',
    'sdk',
    'cli',
    'api',
    'browser',
    'compiler',
    'rust',
    'typescript',
    'python',
    'linux',
    'cloud',
    'chip',
    'gpu',
    'semiconductor',
    'apple',
    'google',
    'microsoft',
    'meta',
    'tesla',
    'nvidia',
    'launch',
    'app',
    'tool',
    '开源',
    '产品',
    '创业',
    '融资',
    '芯片',
    '半导体',
    '手机',
    '小米',
    '华为',
    '苹果',
    '科技',
    '软件',
  ],
  官方·财经数据: [
    'sec',
    'edgar',
    '8-k',
    '10-k',
    'ipo',
    'fred',
    'fed',
    'inflation',
    'cpi',
    'gdp',
    'interest rate',
    'unemployment',
    'housing',
    'treasury',
    'tariff',
    'economy',
    'economic',
    'global',
    'mortality',
    'energy',
    'climate',
    'population',
    'owid',
    'data',
    'spending',
    'budget',
    '股市',
    '利率',
    '通胀',
    '美联储',
    '财报',
    '经济',
    '汇率',
    '房价',
    '政策',
    '宏观',
    '数据',
  ],
  趋势·深挖工具: [
    'trend',
    'trends',
    'patent',
    'supply chain',
    'import',
    'export',
    'search',
    'surge',
    'viral',
    'market',
    'forecast',
    'gdelt',
    '趋势',
    '专利',
    '供应链',
    '出海',
    '飙升',
    '热搜',
    '风向',
    '增长',
  ],
  趣味通识: [
    '知乎',
    '为什么',
    '冷知识',
    '科普',
    '生活',
    '心理',
    '历史',
    '身体',
    '睡眠',
    '咖啡',
    '习惯',
    '日常',
    '常识',
  ],
}

export function classifyTopicDomain(
  title: string,
  summary = '',
  topicId?: string,
): TopicDomain {
  if (topicId) {
    const gp = globalPlatformFromTopicId(topicId)
    if (gp) {
      return moduleToDomain[GLOBAL_PLATFORM_META[gp].moduleId]
    }
    if (topicId.startsWith('qbit-') || topicId.startsWith('juejin-')) {
      return 'AI·学术一手'
    }
    if (topicId.startsWith('ithome-')) {
      return '科技·产品风向'
    }
  }

  const lowerTitle = title.toLowerCase()
  const lowerSummary = summary.toLowerCase()
  let best: TopicDomain = '科技·产品风向'
  let bestScore = 0

  for (const domain of topicDomains) {
    let score = 0
    for (const keyword of domainKeywords[domain]) {
      if (lowerTitle.includes(keyword)) score += 3
      if (lowerSummary.includes(keyword)) score += 1
    }
    if (score > bestScore) {
      bestScore = score
      best = domain
    }
  }

  return bestScore > 0 ? best : '趋势·深挖工具'
}

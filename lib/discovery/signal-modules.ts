export type SignalModuleId =
  | 'tech-product'
  | 'ai-research'
  | 'official-finance'
  | 'trend-deepdive'
  | 'fun-commonsense'

export type SignalRegion = 'cn' | 'global'

export type GlobalSignalPlatform =
  | 'hn'
  | 'ph'
  | 'gh'
  | 'sspai'
  | 'geekpark'
  | 'hf'
  | 'arxiv'
  | 'qbit'
  | 'juejin'
  | 'owid'
  | 'fred'
  | 'sec'
  | 'govcn'
  | 'wscn'
  | 'gtrend'
  | 'woshipm'
  | 'zhihu'
  | 'ifanr'
  | 'gcores'
  | 'quanta'
  | 'conversation'
  | 'aeon'

export type SignalModuleMeta = {
  id: SignalModuleId
  icon: string
  label: string
  shortLabel: string
  description: string
  cnSourcesLabel: string
  globalSourcesLabel: string
  accent: string
}

export const SIGNAL_MODULES: readonly SignalModuleMeta[] = [
  {
    id: 'tech-product',
    icon: '🔧',
    label: '科技·产品风向',
    shortLabel: '科技·产品',
    description:
      '国内一线科技产品深评 × 硅谷极客与 GitHub 开源一手信号，全站内深度解读',
    cnSourcesLabel: '少数派 · 极客公园',
    globalSourcesLabel: 'Hacker News · Product Hunt · GitHub',
    accent: '#2563eb',
  },
  {
    id: 'ai-research',
    icon: '🤖',
    label: 'AI·学术一手',
    shortLabel: 'AI·学术',
    description:
      '国内 AI 产业工程一线 × 全球开源论文预印本，直连源头并输出通俗中文拆解',
    cnSourcesLabel: '量子位 · 掘金 AI',
    globalSourcesLabel: 'Hugging Face · arXiv',
    accent: '#7c3aed',
  },
  {
    id: 'official-finance',
    icon: '📊',
    label: '官方·财经数据',
    shortLabel: '官方·财经',
    description:
      '中国政府网政策与华尔街见闻宏观 × 美联储 FRED 与 Our World in Data 民生大数据',
    cnSourcesLabel: '中国政府网 · 华尔街见闻',
    globalSourcesLabel: 'FRED 美联储 · Our World in Data',
    accent: '#0f766e',
  },
  {
    id: 'trend-deepdive',
    icon: '📈',
    label: '趋势·深挖',
    shortLabel: '趋势·深挖',
    description:
      '国内产品与产业趋势深挖 × Google Trends 全球实时飙升词，拒绝娱乐八卦',
    cnSourcesLabel: '人人都是产品经理',
    globalSourcesLabel: 'Google Trends 全球飙升',
    accent: '#ea580c',
  },
  {
    id: 'fun-commonsense',
    icon: '🌱',
    label: '趣味通识',
    shortLabel: '趣味通识',
    description:
      '专为初学者和大学生准备：国内外顶级科普、人文脑洞与生活冷知识，好玩又长见识',
    cnSourcesLabel: '知乎日报 · 爱范儿 · 机核',
    globalSourcesLabel: 'Quanta · The Conversation · Aeon',
    accent: '#16a34a',
  },
] as const

export const SIGNAL_MODULE_MAP: Record<SignalModuleId, SignalModuleMeta> = {
  'tech-product': SIGNAL_MODULES[0],
  'ai-research': SIGNAL_MODULES[1],
  'official-finance': SIGNAL_MODULES[2],
  'trend-deepdive': SIGNAL_MODULES[3],
  'fun-commonsense': SIGNAL_MODULES[4],
}

export const GLOBAL_PLATFORM_META: Record<
  GlobalSignalPlatform,
  {
    name: string
    region: SignalRegion
    moduleId: SignalModuleId
    boardUrl: string
    boardLabel: string
    sourceLinkLabel: string
  }
> = {
  // 国内一线（8 大公开稳定顶级源）
  sspai: {
    name: '少数派',
    region: 'cn',
    moduleId: 'tech-product',
    boardUrl: 'https://sspai.com/',
    boardLabel: '少数派首页 ↗',
    sourceLinkLabel: '查看少数派原文 ↗',
  },
  geekpark: {
    name: '极客公园',
    region: 'cn',
    moduleId: 'tech-product',
    boardUrl: 'https://www.geekpark.net/',
    boardLabel: '极客公园首页 ↗',
    sourceLinkLabel: '查看极客公园原文 ↗',
  },
  qbit: {
    name: '量子位',
    region: 'cn',
    moduleId: 'ai-research',
    boardUrl: 'https://www.qbitai.com/',
    boardLabel: '量子位首页 ↗',
    sourceLinkLabel: '查看量子位原文 ↗',
  },
  juejin: {
    name: '掘金 AI',
    region: 'cn',
    moduleId: 'ai-research',
    boardUrl: 'https://juejin.cn/ai',
    boardLabel: '掘金 AI 频道 ↗',
    sourceLinkLabel: '查看掘金原文 ↗',
  },
  govcn: {
    name: '中国政府网',
    region: 'cn',
    moduleId: 'official-finance',
    boardUrl: 'https://www.gov.cn/zhengce/',
    boardLabel: '中国政府网政策库 ↗',
    sourceLinkLabel: '查看政策原文 ↗',
  },
  wscn: {
    name: '华尔街见闻',
    region: 'cn',
    moduleId: 'official-finance',
    boardUrl: 'https://wallstreetcn.com/',
    boardLabel: '华尔街见闻首页 ↗',
    sourceLinkLabel: '查看华尔街见闻原文 ↗',
  },
  woshipm: {
    name: '人人都是产品经理',
    region: 'cn',
    moduleId: 'trend-deepdive',
    boardUrl: 'https://www.woshipm.com/',
    boardLabel: '人人都是产品经理 ↗',
    sourceLinkLabel: '查看原文深度文章 ↗',
  },
  zhihu: {
    name: '知乎日报',
    region: 'cn',
    moduleId: 'fun-commonsense',
    boardUrl: 'https://daily.zhihu.com/',
    boardLabel: '知乎日报 ↗',
    sourceLinkLabel: '查看知乎日报原文 ↗',
  },
  ifanr: {
    name: '爱范儿',
    region: 'cn',
    moduleId: 'fun-commonsense',
    boardUrl: 'https://www.ifanr.com/',
    boardLabel: '爱范儿首页 ↗',
    sourceLinkLabel: '查看爱范儿原文 ↗',
  },
  gcores: {
    name: '机核',
    region: 'cn',
    moduleId: 'fun-commonsense',
    boardUrl: 'https://www.gcores.com/',
    boardLabel: '机核网首页 ↗',
    sourceLinkLabel: '查看机核原文 ↗',
  },
  quanta: {
    name: 'Quanta 科普',
    region: 'global',
    moduleId: 'fun-commonsense',
    boardUrl: 'https://www.quantamagazine.org/',
    boardLabel: 'Quanta Magazine ↗',
    sourceLinkLabel: '查看 Quanta 科普原文 ↗',
  },
  conversation: {
    name: 'The Conversation',
    region: 'global',
    moduleId: 'fun-commonsense',
    boardUrl: 'https://theconversation.com/global',
    boardLabel: 'The Conversation ↗',
    sourceLinkLabel: '查看学者科普原文 ↗',
  },
  aeon: {
    name: 'Aeon 思想',
    region: 'global',
    moduleId: 'fun-commonsense',
    boardUrl: 'https://aeon.co/',
    boardLabel: 'Aeon Essays ↗',
    sourceLinkLabel: '查看 Aeon 原文 ↗',
  },

  // 海外一手（9 大公开稳定顶级源）
  hn: {
    name: 'Hacker News',
    region: 'global',
    moduleId: 'tech-product',
    boardUrl: 'https://news.ycombinator.com/',
    boardLabel: 'Hacker News 首页 ↗',
    sourceLinkLabel: '查看 HN 原文 / 讨论 ↗',
  },
  ph: {
    name: 'Product Hunt',
    region: 'global',
    moduleId: 'tech-product',
    boardUrl: 'https://www.producthunt.com/',
    boardLabel: 'Product Hunt 今日榜 ↗',
    sourceLinkLabel: '查看 Product Hunt 产品页 ↗',
  },
  gh: {
    name: 'GitHub Trending',
    region: 'global',
    moduleId: 'tech-product',
    boardUrl: 'https://github.com/trending',
    boardLabel: 'GitHub Trending ↗',
    sourceLinkLabel: '查看 GitHub 开源仓库 ↗',
  },
  hf: {
    name: 'Hugging Face',
    region: 'global',
    moduleId: 'ai-research',
    boardUrl: 'https://huggingface.co/papers',
    boardLabel: 'Hugging Face Daily Papers ↗',
    sourceLinkLabel: '查看 Hugging Face 论文页 ↗',
  },
  arxiv: {
    name: 'arXiv',
    region: 'global',
    moduleId: 'ai-research',
    boardUrl: 'https://arxiv.org/list/cs.AI/recent',
    boardLabel: 'arXiv cs.AI 最新预印本 ↗',
    sourceLinkLabel: '查看 arXiv 论文原文 ↗',
  },
  owid: {
    name: 'Our World in Data',
    region: 'global',
    moduleId: 'official-finance',
    boardUrl: 'https://ourworldindata.org/',
    boardLabel: 'Our World in Data 官网 ↗',
    sourceLinkLabel: '查看 OWID 数据报告 ↗',
  },
  fred: {
    name: 'FRED 美联储数据',
    region: 'global',
    moduleId: 'official-finance',
    boardUrl: 'https://fredblog.stlouisfed.org/',
    boardLabel: 'FRED 官方经济博客 ↗',
    sourceLinkLabel: '查看 FRED 官方原文 ↗',
  },
  sec: {
    name: 'SEC EDGAR',
    region: 'global',
    moduleId: 'official-finance',
    boardUrl: 'https://www.sec.gov/edgar/searchedgar/companysearch',
    boardLabel: 'SEC EDGAR 公告库 ↗',
    sourceLinkLabel: '查看 SEC 官方原件 ↗',
  },
  gtrend: {
    name: 'Google Trends',
    region: 'global',
    moduleId: 'trend-deepdive',
    boardUrl: 'https://trends.google.com/trending',
    boardLabel: 'Google Trends 全球热搜 ↗',
    sourceLinkLabel: '查看趋势关联原文 ↗',
  },
}

export function isGlobalSignalTopicId(id: string) {
  return /^(hn|ph|gh|sspai|geekpark|hf|arxiv|qbit|juejin|owid|fred|sec|govcn|wscn|gtrend|woshipm|zhihu|ifanr|gcores|quanta|conversation|aeon)-[A-Za-z0-9_.-]{4,32}$/.test(
    id,
  )
}

export function globalPlatformFromTopicId(
  id: string,
): GlobalSignalPlatform | null {
  const prefix = id.split('-')[0] as GlobalSignalPlatform
  return prefix in GLOBAL_PLATFORM_META ? prefix : null
}

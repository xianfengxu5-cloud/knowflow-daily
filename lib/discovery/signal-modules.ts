export type SignalModuleId =
  | 'hot-focus'
  | 'tech-product'
  | 'github-hot'
  | 'ai-research'
  | 'official-finance'
  | 'trend-deepdive'
  | 'fun-commonsense'

export type SignalRegion = 'cn' | 'global'

export type GlobalSignalPlatform =
  | 'thepaper'
  | 'toutiao'
  | 'bdhot'
  | 'chinanews'
  | 'bbczh'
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
    id: 'hot-focus',
    icon: '🔥',
    label: '今日热议',
    shortLabel: '今日热议',
    description:
      '全网正在讨论的国际政经、国内重磅与社会商业大事——自动过滤明星八卦，用理性三层视角讲透',
    cnSourcesLabel: '澎湃新闻 · 今日头条 · 百度热搜(去八卦)',
    globalSourcesLabel: '中新网国际 · BBC 中文',
    accent: '#dc2626',
  },
  {
    id: 'tech-product',
    icon: '🤖',
    label: '科技与 AI',
    shortLabel: '科技·AI',
    description:
      '合并国内科技/AI 一线与硅谷开源前沿，拒绝晦涩黑话，挑普通人也能看懂的硬核进展',
    cnSourcesLabel: '少数派 · 极客公园 · 量子位 · 掘金 AI',
    globalSourcesLabel: 'Hacker News · Product Hunt · Hugging Face',
    accent: '#2563eb',
  },
  {
    id: 'github-hot',
    icon: '🐙',
    label: 'GitHub 爆火',
    shortLabel: 'GitHub 开源',
    description:
      '专给工程师与预备工程师：近 14 天暴涨新星 × 近 90 天最火开源项目，自动翻译中文用途与深度拆解',
    cnSourcesLabel: '近 14 天暴涨新星（GitHub Rising）',
    globalSourcesLabel: '近 90 天高星热门（GitHub Top）',
    accent: '#111827',
  },
  {
    id: 'official-finance',
    icon: '📊',
    label: '财经与商业',
    shortLabel: '财经·商业',
    description:
      '宏观政策、资本市场与消费商业风向 × 全球权威经济大数据，看清钱和机会流向哪里',
    cnSourcesLabel: '华尔街见闻 · 中国政府网 · 人人都是产品经理',
    globalSourcesLabel: 'Our World in Data · FRED 美联储',
    accent: '#0f766e',
  },
  {
    id: 'fun-commonsense',
    icon: '🌱',
    label: '趣味通识',
    shortLabel: '趣味通识',
    description:
      '国内外顶级科普、人文脑洞与生活冷知识，轻松读完顺手涨点真姿势',
    cnSourcesLabel: '知乎日报 · 爱范儿 · 机核',
    globalSourcesLabel: 'Quanta · The Conversation · Aeon',
    accent: '#16a34a',
  },
] as const

export const SIGNAL_MODULE_MAP: Record<SignalModuleId, SignalModuleMeta> = {
  'hot-focus': SIGNAL_MODULES[0],
  'tech-product': SIGNAL_MODULES[1],
  'github-hot': SIGNAL_MODULES[2],
  'ai-research': SIGNAL_MODULES[1],
  'official-finance': SIGNAL_MODULES[3],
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
  // 今日热议（去八卦高热时政 / 国际 / 社会商业大事）
  thepaper: {
    name: '澎湃新闻',
    region: 'cn',
    moduleId: 'hot-focus',
    boardUrl: 'https://www.thepaper.cn/',
    boardLabel: '澎湃新闻首页 ↗',
    sourceLinkLabel: '查看澎湃新闻原文 ↗',
  },
  toutiao: {
    name: '今日头条热榜',
    region: 'cn',
    moduleId: 'hot-focus',
    boardUrl: 'https://www.toutiao.com/',
    boardLabel: '今日头条热榜 ↗',
    sourceLinkLabel: '查看头条热榜原话题 ↗',
  },
  bdhot: {
    name: '百度热搜精选',
    region: 'cn',
    moduleId: 'hot-focus',
    boardUrl: 'https://top.baidu.com/board?tab=realtime',
    boardLabel: '百度热搜实时榜 ↗',
    sourceLinkLabel: '查看百度热搜原词条 ↗',
  },
  chinanews: {
    name: '中新网国际',
    region: 'global',
    moduleId: 'hot-focus',
    boardUrl: 'https://www.chinanews.com.cn/world/',
    boardLabel: '中国新闻网国际频道 ↗',
    sourceLinkLabel: '查看中新网原文 ↗',
  },
  bbczh: {
    name: 'BBC 中文',
    region: 'global',
    moduleId: 'hot-focus',
    boardUrl: 'https://www.bbc.com/zhongwen/simp',
    boardLabel: 'BBC 中文首页 ↗',
    sourceLinkLabel: '查看 BBC 中文原文 ↗',
  },

  // 国内一线（科技 / 财经 / 科普）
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
    name: 'GitHub 开源',
    region: 'global',
    moduleId: 'github-hot',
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
  return /^(thepaper|toutiao|bdhot|chinanews|bbczh|hn|ph|gh|sspai|geekpark|hf|arxiv|qbit|juejin|owid|fred|sec|govcn|wscn|gtrend|woshipm|zhihu|ifanr|gcores|quanta|conversation|aeon)-[A-Za-z0-9_.-]{4,32}$/.test(
    id,
  )
}

export function globalPlatformFromTopicId(
  id: string,
): GlobalSignalPlatform | null {
  const prefix = id.split('-')[0] as GlobalSignalPlatform
  return prefix in GLOBAL_PLATFORM_META ? prefix : null
}

import { signResearch } from '../../../../../lib/deepseek/card'
import { research } from '../../../../../lib/deepseek/research'

const questions = [
  {
    title: '比赛经过和关键转折',
    query:
      '拜仁 布拉格斯拉维亚 3比5 欧冠 2026年12月8日 官方战报 进球 UEFA Bayern Slavia Prague',
  },
  {
    title: '欧冠联赛阶段和出线影响',
    query:
      '2026/27 欧冠 联赛阶段 晋级规则 拜仁 3比5 布拉格斯拉维亚 第6轮 积分 出线 UEFA',
  },
  {
    title: '欧足联官方赛制',
    query:
      'site:uefa.com 2026/27 Champions League league phase top eight 9 to 24 knockout play-offs format',
  },
  {
    title: '「斯坦独造四球」有没有证据',
    query:
      '拜仁 3比5 布拉格斯拉维亚 斯坦尼西奇 失球 回放 战术复盘 2026年12月8日',
  },
]

export async function POST() {
  const key = process.env.DEEPSEEK_API_KEY?.trim()
  if (!key) {
    return Response.json(
      { error: '本地服务尚未配置 DeepSeek 密钥，联网搜索还未发出。' },
      { status: 503 },
    )
  }

  const groups = await research(questions, key)
  const hasSources = groups.some(({ sources }) =>
    sources.some(({ body, snippet }) => body || snippet),
  )
  return Response.json(
    { groups, signature: hasSources ? signResearch(groups, key) : undefined },
    { status: groups.every((group) => group.error) ? 502 : 200 },
  )
}

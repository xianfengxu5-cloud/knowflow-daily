import { bayernSnapshotTopicId } from '../lib/discovery/douyin-snapshot'

export const featuredTopic = {
  id: 'bayern-slavia',
  path: `/topics/${bayernSnapshotTopicId}`,
  title: '拜仁主场 3:5 不敌布拉格斯拉维亚',
  category: '足球',
  curatedAt: '2026-12-09',
  summary: '奥利塞一度将分差缩小到一球，布拉格斯拉维亚随后打进第五球。',
  overview:
    '北京时间 2026 年 12 月 9 日凌晨，拜仁在欧冠联赛阶段第 6 轮主场迎战布拉格斯拉维亚。拜仁率先破门，半场以 1:3 落后。奥利塞将比分追到 3:4 后，客队很快再次进球，最终以 5:3 获胜。',
  videoUrl: 'https://v.douyin.com/8Y9X4aXk53I/',
  highlightsUrl:
    'https://fcbayern.com/fcbayerntv/en/videos/2026/highlights/12/video-highlights-bayern-vs.-slavia-prague',
  sources: [
    {
      title: '欧足联 · 官方比赛记录',
      url: 'https://www.uefa.com/uefachampionsleague/match/2049643--bayern-vs-slavia-praha/',
    },
    {
      title: '拜仁慕尼黑 · 官方战报',
      url: 'https://fcbayern.com/en/news/matchreports/2026/12/match-report-champions-league-fc-bayern-v-slavia-prague-081226',
    },
  ],
}

export const bayernBriefingSources = [
  featuredTopic.sources[1],
  {
    title: '欧足联 · 欧冠联赛阶段规则',
    url: 'https://www.uefa.com/uefachampionsleague/news/0291-1bd88ae04870-e1e038c319e3-1000--champions-league-league-phase-standings-how-t/',
  },
  {
    title: '欧足联 · 各队赛程和赛果',
    url: 'https://www.uefa.com/uefachampionsleague/news/02a8-2176fa83582b-d99f0b27f405-1000--2026-27-champions-league-fixtures-and-results-by-team/',
  },
]

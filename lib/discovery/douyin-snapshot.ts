export const douyinSnapshot = {
  date: '2026-12-09',
  capturedAt: '2026-12-09T22:05:00+08:00',
  source: 'https://okdata.online/zh/tools/hot-search/douyin/2026-12-09/',
}

function snapshotTopicId(rank: number) {
  return `douyin-${douyinSnapshot.date}-${rank}`
}

export const bayernSnapshotTopicId = snapshotTopicId(5)
export const wttSnapshotTopicId = snapshotTopicId(2)

const titles = [
  '总书记希望文艺工作者做这样的人',
  'WTT香港总决赛今日开赛',
  '第十六届中国航展',
  '建设统一大市场如何让百姓有感有得',
  '拜仁3:5不敌布拉格斯拉维亚',
  '异环1.6版本前瞻',
  '苹果糖成新晋热门甜品',
  '这是我的跨年穿搭',
  '欧冠多特蒙德vs国际米兰',
  '胡先煦听伯伯的话咱去天津',
]

export const douyinTopics = titles.map((title, index) => {
  const rank = index + 1
  return {
    rank,
    topicId: snapshotTopicId(rank),
    title,
    boardDate: douyinSnapshot.date,
    pinned: rank === 1,
  }
})

export function readDouyinSnapshotTopic(topicId: string) {
  return douyinTopics.find((topic) => topic.topicId === topicId)
}

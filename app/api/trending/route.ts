import { createBaiduBoardLoader } from '../../../lib/discovery/baidu-board'
import { readBaiduTrends } from '../../../lib/discovery/baidu-trends'
import {
  baiduTopicId,
  saveBaiduTopics,
} from '../../../lib/supabase/baidu-topics'

const loadBaiduBoard = createBaiduBoardLoader(
  readBaiduTrends,
  Date.now,
  saveBaiduTopics,
)

export async function GET() {
  const board = await loadBaiduBoard()
  const trends = board.trends.map((trend) => ({
    ...trend,
    topicId: baiduTopicId(trend.title),
  }))
  return Response.json(
    { ...board, trends },
    {
      status: board.trends.length ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    },
  )
}

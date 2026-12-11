import { timingSafeEqual } from 'node:crypto'
import { baiduRefreshToken } from '../../../../lib/discovery/baidu-refresh-auth.mjs'
import {
  readAiFrontierBoard,
  readBilibiliBoard,
  readIthomeBoard,
} from '../../../../lib/discovery/external-boards'
import { saveExternalBoardTopics } from '../../../../lib/supabase/external-topics'

export async function POST(request: Request) {
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  const token = request.headers.get('x-knowflow-refresh') ?? ''
  if (
    !secret ||
    !/^[a-f0-9]{64}$/.test(token) ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(baiduRefreshToken(secret)))
  ) {
    return new Response(null, { status: 401 })
  }

  const [aiBoard, bilibiliBoard, ithomeBoard] = await Promise.all([
    readAiFrontierBoard(),
    readBilibiliBoard(),
    readIthomeBoard(),
  ])
  const items = [...aiBoard.items, ...bilibiliBoard.items, ...ithomeBoard.items]
  if (items.length > 0) {
    await saveExternalBoardTopics(items)
  }

  return Response.json({
    topicIds: items.map(({ topicId }) => topicId),
    counts: {
      ai: aiBoard.items.length,
      bilibili: bilibiliBoard.items.length,
      ithome: ithomeBoard.items.length,
    },
  })
}

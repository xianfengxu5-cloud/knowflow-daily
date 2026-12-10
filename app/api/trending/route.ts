import { timingSafeEqual } from 'node:crypto'
import { createBaiduBoardLoader } from '../../../lib/discovery/baidu-board'
import { baiduRefreshToken } from '../../../lib/discovery/baidu-refresh-auth.mjs'
import { readBaiduTrends } from '../../../lib/discovery/baidu-trends'
import {
  readBaiduBoardSnapshot,
  saveBaiduBoardSnapshot,
} from '../../../lib/supabase/baidu-topics'

const loadBaiduBoard = createBaiduBoardLoader(
  readBaiduTrends,
  Date.now,
  saveBaiduBoardSnapshot,
)

export async function GET() {
  const board = await readBaiduBoardSnapshot().catch(() => ({
    trends: [],
    stale: true,
  }))
  return Response.json(board, {
    status: board.trends.length ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  })
}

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
  const board = await loadBaiduBoard()
  if (board.stale) return new Response(null, { status: 502 })
  return Response.json({ capturedAt: board.trends[0].capturedAt })
}

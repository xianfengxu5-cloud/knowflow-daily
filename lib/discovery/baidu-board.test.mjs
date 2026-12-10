import { deepEqual, equal, rejects } from 'node:assert/strict'
import { test } from 'node:test'
import { createBaiduBoardLoader, parseBaiduTrends } from './baidu-board.ts'

const capturedAt = '2026-12-09T12:20:00.000Z'
const rows = Array.from({ length: 12 }, (_, index) => ({
  index,
  word: `新闻 ${index + 1}`,
}))

function mockPage(content) {
  return `<!--s-data:${JSON.stringify({
    data: { cards: [{ component: 'rankList', content }] },
  })}-->`
}

test('读取名次并排除置顶条目', () => {
  const html = mockPage(
    [{ index: 0, word: '置顶话题', isTop: true }, ...rows].reverse(),
  )
  const trends = parseBaiduTrends(html, capturedAt)
  deepEqual(
    trends.map(({ rank }) => rank),
    rows.map(({ index }) => index + 1),
  )
  equal(trends[0].title, '新闻 1')
  equal(trends[0].capturedAt, capturedAt)
})

test('同步请求共用一次获取，缓存过期后读取新的前十', async () => {
  let clock = Date.parse(capturedAt)
  let requests = 0
  const load = createBaiduBoardLoader(
    async () => {
      requests++
      return parseBaiduTrends(mockPage(rows), new Date(clock).toISOString())
    },
    () => clock,
  )

  const [first, sameTime] = await Promise.all([load(), load()])
  equal(requests, 1)
  deepEqual(first, sameTime)
  equal(first.trends.length, 10)
  equal(first.stale, false)
  await load()
  equal(requests, 1)

  clock += 120_000
  const refreshed = await load()
  equal(requests, 2)
  equal(refreshed.trends[0].capturedAt, new Date(clock).toISOString())
})

test('榜单缺少名次时保留最近成功的完整列表', async () => {
  let clock = Date.parse(capturedAt)
  let content = rows
  const load = createBaiduBoardLoader(
    async () =>
      parseBaiduTrends(mockPage(content), new Date(clock).toISOString()),
    () => clock,
  )
  const first = await load()
  clock += 120_000
  content = rows.filter(({ index }) => index !== 4)
  const stale = await load()
  equal(stale.stale, true)
  deepEqual(stale.trends, first.trends)
})

test('首次请求失败时返回空状态，之后可以重试', async () => {
  let clock = Date.parse(capturedAt)
  let available = false
  const read = async () =>
    parseBaiduTrends(available ? mockPage(rows) : '<html></html>', capturedAt)
  await rejects(read)
  const load = createBaiduBoardLoader(read, () => clock)
  deepEqual(await load(), { stale: true, trends: [] })
  clock += 15_000
  available = true
  equal((await load()).trends.length, 10)
})

test('新榜单热点保存失败时继续显示已能打开的上一批', async () => {
  let clock = Date.parse(capturedAt)
  let saves = 0
  const load = createBaiduBoardLoader(
    async () => parseBaiduTrends(mockPage(rows), new Date(clock).toISOString()),
    () => clock,
    async (trends) => {
      equal(trends.length, 10)
      if (++saves === 2) throw new Error('保存失败')
    },
  )
  const first = await load()
  equal(first.stale, false)
  clock += 120_000
  const failure = await load()
  equal(failure.stale, true)
  deepEqual(failure.trends, first.trends)
})

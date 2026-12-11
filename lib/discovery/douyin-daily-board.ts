export const douyinDailySchedule = '20 5,11,16,17,19,23 * * *'
const scheduledUtcHours = new Set([5, 11, 16, 17, 19, 23])
const dateInBeijing = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export type DouyinDay = {
  date: string
  capturedAt: string
  source: string
  trends: {
    rank: number
    topicId: string
    title: string
    pinned: boolean
    url?: string
  }[]
}

export function beijingYesterday(now = new Date()) {
  const midnight = new Date(`${dateInBeijing.format(now)}T00:00:00Z`)
  midnight.setUTCDate(midnight.getUTCDate() - 1)
  return midnight.toISOString().slice(0, 10)
}

export function getDouyinScheduledRun(now = new Date()) {
  if (
    !scheduledUtcHours.has(now.getUTCHours()) ||
    now.getUTCMinutes() < 20 ||
    now.getUTCMinutes() >= 35
  ) {
    return undefined
  }
  const slot = new Date(now)
  slot.setUTCMinutes(20, 0, 0)
  return { boardDate: beijingYesterday(slot), slot: slot.toISOString() }
}

export function canRunDouyinSlot(
  boardDate: string,
  slot: string,
  now = new Date(),
) {
  const planned = new Date(slot)
  if (!Number.isFinite(planned.getTime())) return false
  return (
    getDouyinScheduledRun(planned)?.slot === slot &&
    beijingYesterday(now) === boardDate &&
    beijingYesterday(planned) === boardDate &&
    now.getTime() >= planned.getTime() &&
    now.getTime() - planned.getTime() < 15 * 60_000
  )
}

export function douyinTopicDate(topicId: string) {
  return /^douyin-(\d{4}-\d{2}-\d{2})-(?:[1-9]|10)$/.exec(topicId)?.[1]
}

export function douyinBoardLabel(date?: string, now = new Date()) {
  return date === beijingYesterday(now) ? '昨日抖音热榜' : '抖音热榜'
}

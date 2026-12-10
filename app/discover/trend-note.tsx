import type { BaiduTrend } from '../../lib/discovery/types'

const captureTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function TrendNote({ trend }: { trend: BaiduTrend }) {
  return (
    <p className="topic-meta">
      <a href={trend.boardUrl}>百度热搜第 {trend.rank} 名</a>
      {' · '}
      <time dateTime={trend.capturedAt}>
        {captureTime.format(new Date(trend.capturedAt))}采集
      </time>
      <br />
      榜单原题「{trend.title}」
    </p>
  )
}

'use client'

import { useState } from 'react'

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
) {
  const lines: string[] = []
  let current = ''
  for (const char of text) {
    const test = current + char
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = char
      if (lines.length >= maxLines) break
    } else {
      current = test
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current)
  } else if (lines.length === maxLines && current) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`
  }
  return lines
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function PosterButton({
  title,
  conceptTitle,
  conceptText,
  sourceCount,
}: {
  title: string
  conceptTitle: string
  conceptText: string
  sourceCount: number
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  function generatePoster() {
    const canvas = document.createElement('canvas')
    const width = 900
    const height = 1160
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, width, height)
    bg.addColorStop(0, '#16425b')
    bg.addColorStop(0.55, '#0f2b3d')
    bg.addColorStop(1, '#091b27')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)

    // Subtle decorative circles
    ctx.strokeStyle = 'rgba(198, 233, 252, 0.14)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(760, 140, 140, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(760, 140, 92, 0, Math.PI * 2)
    ctx.stroke()

    // Masthead
    ctx.fillStyle = '#c6e9fc'
    ctx.font = '700 28px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.fillText('KnowFlow · 昨日热点日刊', 64, 96)

    const todayLabel = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(new Date())
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)'
    ctx.font = '500 22px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.fillText(`${todayLabel} · 已核对 ${sourceCount} 篇权威报道`, 64, 138)

    // Main Title
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 46px "Microsoft YaHei", "PingFang SC", sans-serif'
    const titleLines = wrapText(ctx, title, width - 128, 3)
    let y = 240
    for (const line of titleLines) {
      ctx.fillText(line, 64, y)
      y += 66
    }

    // White Knowledge Capsule Card
    const cardY = Math.max(430, y + 32)
    const cardH = 540
    drawRoundedRect(ctx, 56, cardY, width - 112, cardH, 28)
    ctx.fillStyle = '#ffffff'
    ctx.fill()

    // Eyebrow pill inside card
    drawRoundedRect(ctx, 92, cardY + 42, 270, 44, 22)
    ctx.fillStyle = '#e4f3fa'
    ctx.fill()
    ctx.fillStyle = '#13384d'
    ctx.font = '700 22px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.fillText('💡 顺手带走 1 个常识', 114, cardY + 72)

    // Concept heading
    ctx.fillStyle = '#13384d'
    ctx.font = '700 34px "Microsoft YaHei", "PingFang SC", sans-serif'
    const conceptHeadLines = wrapText(ctx, conceptTitle, width - 184, 2)
    let cy = cardY + 146
    for (const line of conceptHeadLines) {
      ctx.fillText(line, 92, cy)
      cy += 48
    }

    // Concept body
    ctx.fillStyle = '#334e5c'
    ctx.font = '500 26px "Microsoft YaHei", "PingFang SC", sans-serif'
    const bodyLines = wrapText(ctx, conceptText, width - 184, 7)
    cy += 18
    for (const line of bodyLines) {
      ctx.fillText(line, 92, cy)
      cy += 44
    }

    // Footer
    ctx.fillStyle = 'rgba(198, 233, 252, 0.85)'
    ctx.font = '600 22px system-ui, sans-serif'
    ctx.fillText('knowflow-training-camp.netlify.app', 64, height - 64)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)'
    ctx.font = '500 20px "Microsoft YaHei", "PingFang SC", sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText('用一条热搜，看懂一个世界运行的规律', width - 64, height - 64)

    const dataUrl = canvas.toDataURL('image/png')
    setPreviewUrl(dataUrl)

    const anchor = document.createElement('a')
    anchor.href = dataUrl
    anchor.download = `KnowFlow-知识卡-${title.slice(0, 12)}.png`
    anchor.click()
  }

  return (
    <>
      <button
        type="button"
        className="copy-concept-btn poster-trigger-btn"
        onClick={generatePoster}
      >
        🖼️ 生成分享海报
      </button>
      {previewUrl && (
        <div className="poster-preview-box">
          <div className="poster-preview-head">
            <span>海报已生成并自动下载，长按或右键也可保存：</span>
            <button
              type="button"
              className="copy-concept-btn"
              onClick={() => setPreviewUrl(null)}
            >
              收起预览
            </button>
          </div>
          {/* biome-ignore lint/performance/noImgElement: Data URL canvas preview */}
          <img
            src={previewUrl}
            alt={`${title} 知识分享海报`}
            className="poster-preview-img"
          />
        </div>
      )}
    </>
  )
}

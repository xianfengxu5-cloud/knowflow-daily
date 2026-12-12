'use client'

import { useState } from 'react'

export function ArticleHeroImage({
  src,
  alt,
  sourceName,
  sourceUrl,
  variant = 'detail',
}: {
  src?: string
  alt: string
  sourceName?: string
  sourceUrl?: string
  variant?: 'detail' | 'frontpage' | 'thumb'
}) {
  const [hidden, setHidden] = useState(false)

  const cleanSrc = src?.trim()
  if (!cleanSrc || hidden) return null

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    if (img.naturalWidth > 0 && img.naturalWidth < 100) {
      setHidden(true)
    }
  }

  if (variant === 'thumb') {
    return (
      <div className="trend-card-thumb" aria-hidden="true">
        {/* biome-ignore lint/performance/noImgElement: External RSS cover images use no-referrer hotlink fallback. */}
        <img
          src={cleanSrc}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setHidden(true)}
          onLoad={handleLoad}
        />
      </div>
    )
  }

  if (variant === 'frontpage') {
    return (
      <div className="frontpage-hero-media">
        {/* biome-ignore lint/performance/noImgElement: External RSS cover images use no-referrer hotlink fallback. */}
        <img
          src={cleanSrc}
          alt={alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setHidden(true)}
          onLoad={handleLoad}
        />
        {sourceName && (
          <span className="frontpage-hero-caption">图源：{sourceName}</span>
        )}
      </div>
    )
  }

  return (
    <figure className="article-hero-figure">
      <div className="article-hero-frame">
        {/* biome-ignore lint/performance/noImgElement: External RSS cover images use no-referrer hotlink fallback. */}
        <img
          src={cleanSrc}
          alt={alt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setHidden(true)}
          onLoad={handleLoad}
        />
      </div>
      <figcaption className="article-hero-caption">
        <span>📷 原文配图 · 来源：{sourceName ?? '一线信源'}</span>
        {sourceUrl && (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer">
            查看原文 ↗
          </a>
        )}
      </figcaption>
    </figure>
  )
}

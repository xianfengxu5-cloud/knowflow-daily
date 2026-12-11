'use client'

import Link from 'next/link'
import { useState } from 'react'
import { type TopicDomain, topicDomains } from '../../lib/discovery/categories'

export type GraphTopicNode = {
  topicId: string
  title: string
  concept: string
  summary?: string
  domain: TopicDomain
  sourceCount: number
}

const domainColors: Record<
  TopicDomain,
  { fill: string; stroke: string; bg: string }
> = {
  科技·产品风向: { fill: '#1d4ed8', stroke: '#2563eb', bg: '#e8f0fe' },
  AI·学术一手: { fill: '#6d28d9', stroke: '#7c3aed', bg: '#f3e8ff' },
  官方·财经数据: { fill: '#0f766e', stroke: '#0d9488', bg: '#e6f6f2' },
  趋势·深挖工具: { fill: '#c2410c', stroke: '#ea580c', bg: '#fff1e6' },
  趣味通识: { fill: '#15803d', stroke: '#16a34a', bg: '#e9f9ef' },
}

export function KnowledgeGraphExplorer({
  nodes,
  totalArchive,
}: {
  nodes: GraphTopicNode[]
  totalArchive: number
}) {
  const [selectedDomain, setSelectedDomain] = useState<TopicDomain | '全部'>(
    '全部',
  )
  const [selectedNode, setSelectedNode] = useState<GraphTopicNode | null>(
    nodes[0] ?? null,
  )

  const domainGroups = topicDomains.map((domain) => {
    const items = nodes.filter((node) => node.domain === domain)
    return { domain, items }
  })

  const activeItems =
    selectedDomain === '全部'
      ? nodes
      : nodes.filter((node) => node.domain === selectedDomain)

  const cx = 340
  const cy = 220
  const domainRadius = 112
  const topicRadius = 188

  const domainPositions = domainGroups.map((group, idx) => {
    const angle = (idx / domainGroups.length) * Math.PI * 2 - Math.PI / 2
    return {
      ...group,
      angle,
      x: cx + Math.cos(angle) * domainRadius,
      y: cy + Math.sin(angle) * domainRadius,
    }
  })

  const plottedTopics = domainPositions.flatMap((group) => {
    const sample = group.items.slice(0, 3)
    return sample.map((item, subIdx) => {
      const spread = (subIdx - (sample.length - 1) / 2) * 0.34
      const angle = group.angle + spread
      return {
        item,
        parentX: group.x,
        parentY: group.y,
        x: cx + Math.cos(angle) * topicRadius,
        y: cy + Math.sin(angle) * topicRadius,
      }
    })
  })

  return (
    <div className="graph-shell">
      <section className="graph-stage-grid" aria-label="交互式知识关系图谱">
        <div className="graph-canvas-card">
          <div className="graph-canvas-head">
            <div>
              <h2>热点概念关系图谱</h2>
              <p className="boards-section-sub">
                点击任意领域或概念节点，探索全库 {totalArchive}{' '}
                篇解读之间的知识联系
              </p>
            </div>
            {selectedDomain !== '全部' && (
              <button
                type="button"
                className="reset-filter-button"
                onClick={() => setSelectedDomain('全部')}
              >
                显示全部领域
              </button>
            )}
          </div>

          <div className="graph-svg-wrap">
            <svg
              viewBox="0 0 680 440"
              className="graph-svg"
              role="img"
              aria-label="KnowFlow 热点知识关系图谱"
            >
              {domainPositions.map((group) => {
                const dimmed =
                  selectedDomain !== '全部' && selectedDomain !== group.domain
                return (
                  <line
                    key={`hub-${group.domain}`}
                    x1={cx}
                    y1={cy}
                    x2={group.x}
                    y2={group.y}
                    stroke="#b9ced9"
                    strokeWidth={dimmed ? 1 : 2}
                    strokeOpacity={dimmed ? 0.28 : 0.85}
                  />
                )
              })}

              {plottedTopics.map(({ item, parentX, parentY, x, y }) => {
                const dimmed =
                  selectedDomain !== '全部' && selectedDomain !== item.domain
                const isSelected = selectedNode?.topicId === item.topicId
                return (
                  <line
                    key={`edge-${item.topicId}`}
                    x1={parentX}
                    y1={parentY}
                    x2={x}
                    y2={y}
                    stroke={
                      isSelected ? domainColors[item.domain].fill : '#cbdce5'
                    }
                    strokeWidth={isSelected ? 2.4 : 1.2}
                    strokeOpacity={dimmed ? 0.2 : 0.9}
                  />
                )
              })}

              <g className="graph-center-node">
                <circle cx={cx} cy={cy} r={38} fill="#13384d" />
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="12"
                  fontWeight="700"
                >
                  KnowFlow
                </text>
                <text
                  x={cx}
                  y={cy + 13}
                  textAnchor="middle"
                  fill="#c6e9fc"
                  fontSize="10"
                >
                  {totalArchive} 篇知识
                </text>
              </g>

              {domainPositions.map((group) => {
                const color = domainColors[group.domain]
                const isActive = selectedDomain === group.domain
                const dimmed =
                  selectedDomain !== '全部' && selectedDomain !== group.domain
                return (
                  // biome-ignore lint/a11y/useSemanticElements: SVG group node cannot use HTML button.
                  <g
                    key={`node-${group.domain}`}
                    className="graph-clickable"
                    role="button"
                    tabIndex={0}
                    opacity={dimmed ? 0.35 : 1}
                    onClick={() => {
                      const next =
                        selectedDomain === group.domain ? '全部' : group.domain
                      setSelectedDomain(next)
                      if (group.items[0]) setSelectedNode(group.items[0])
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        const next =
                          selectedDomain === group.domain
                            ? '全部'
                            : group.domain
                        setSelectedDomain(next)
                        if (group.items[0]) setSelectedNode(group.items[0])
                      }
                    }}
                  >
                    <circle
                      cx={group.x}
                      cy={group.y}
                      r={isActive ? 31 : 27}
                      fill={color.fill}
                      stroke={isActive ? '#0c2230' : '#ffffff'}
                      strokeWidth={isActive ? 3 : 2}
                    />
                    <text
                      x={group.x}
                      y={group.y - 2}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {group.domain}
                    </text>
                    <text
                      x={group.x}
                      y={group.y + 12}
                      textAnchor="middle"
                      fill="#e2f2fa"
                      fontSize="9.5"
                    >
                      {group.items.length} 篇
                    </text>
                  </g>
                )
              })}

              {plottedTopics.map(({ item, x, y }) => {
                const color = domainColors[item.domain]
                const isSelected = selectedNode?.topicId === item.topicId
                const dimmed =
                  selectedDomain !== '全部' && selectedDomain !== item.domain
                const shortLabel =
                  item.concept.length > 7
                    ? `${item.concept.slice(0, 7)}…`
                    : item.concept
                return (
                  // biome-ignore lint/a11y/useSemanticElements: SVG group node cannot use HTML button.
                  <g
                    key={`topic-${item.topicId}`}
                    className="graph-clickable"
                    role="button"
                    tabIndex={0}
                    opacity={dimmed ? 0.22 : 1}
                    onClick={() => {
                      setSelectedNode(item)
                      setSelectedDomain(item.domain)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setSelectedNode(item)
                        setSelectedDomain(item.domain)
                      }
                    }}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 10 : 7.5}
                      fill={isSelected ? color.fill : color.bg}
                      stroke={color.fill}
                      strokeWidth={isSelected ? 2.5 : 1.6}
                    />
                    <text
                      x={x}
                      y={y + 21}
                      textAnchor="middle"
                      fill="#182b35"
                      fontSize="10"
                      fontWeight={isSelected ? '700' : '500'}
                    >
                      {shortLabel}
                    </text>
                  </g>
                )
              })}
            </svg>
          </div>
        </div>

        <aside className="graph-inspector" aria-live="polite">
          <span className="briefing-eyebrow">节点知识详情</span>
          {selectedNode ? (
            <>
              <div className="graph-inspector-meta">
                <span className="trend-card-domain">{selectedNode.domain}</span>
                <span className="trend-card-sources">
                  已核对 {selectedNode.sourceCount} 篇报道
                </span>
              </div>
              <p className="graph-inspector-concept">
                💡 核心概念：{selectedNode.concept}
              </p>
              <h3>{selectedNode.title}</h3>
              {selectedNode.summary && (
                <p className="graph-inspector-summary">
                  {selectedNode.summary}
                </p>
              )}
              <Link
                className="button"
                href={`/topics/${selectedNode.topicId}`}
                prefetch={false}
              >
                深入阅读这篇解读 →
              </Link>
            </>
          ) : (
            <p className="home-status">
              点击左侧图谱中的任意节点查看概念详情。
            </p>
          )}
        </aside>
      </section>

      <section className="graph-dictionary" aria-labelledby="dict-heading">
        <div className="frontpage-header">
          <div>
            <h2 id="dict-heading">
              {selectedDomain === '全部'
                ? '全站常识胶囊词典'
                : `${selectedDomain} · 关联知识点`}
            </h2>
            <p className="boards-section-sub">
              共收录 {activeItems.length}{' '}
              个从真实热点中提炼的底层概念，点任意卡片直接阅读
            </p>
          </div>
          <div className="domain-filter-row">
            {(['全部', ...topicDomains] as const).map((item) => (
              <button
                key={item}
                type="button"
                className="domain-pill"
                aria-pressed={selectedDomain === item}
                onClick={() => setSelectedDomain(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <ol className="trend-grid">
          {activeItems.slice(0, 24).map((node) => (
            <li key={node.topicId} className="trend-grid-item">
              <Link
                className="trend-card"
                href={`/topics/${node.topicId}`}
                prefetch={false}
              >
                <div className="trend-card-meta">
                  <span className="trend-card-domain">{node.domain}</span>
                  <span className="trend-card-sources">
                    已核对 {node.sourceCount} 篇报道
                  </span>
                </div>
                <p className="graph-capsule-label">💡 {node.concept}</p>
                <h3 className="trend-card-title">{node.title}</h3>
                {node.summary && (
                  <p className="trend-card-summary">{node.summary}</p>
                )}
                <span className="trend-card-cta">探索这个知识点 →</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

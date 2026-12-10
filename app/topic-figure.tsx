import type { ReactNode } from 'react'
import type { TopicVisual } from '../lib/discovery/topic-visual'

export function TopicFigure({
  visual,
  children,
  renderSources,
}: {
  visual: TopicVisual
  children?: ReactNode
  renderSources?: (ids: number[]) => ReactNode
}) {
  return (
    <figure className="topic-figure">
      <figcaption>
        <strong>{visual.title}</strong>
      </figcaption>
      {visual.kind === 'flow' ? (
        <div className="topic-figure-paths">
          {visual.rows.map(({ label, steps, direction, sources }) => (
            <div key={label}>
              <p className="topic-figure-label">
                {label} {sources && renderSources?.(sources)}
              </p>
              <ol
                className={
                  direction === 'reverse'
                    ? 'topic-figure-steps topic-figure-steps-reverse'
                    : 'topic-figure-steps'
                }
                aria-label={label}
              >
                {steps.map((step, index) => (
                  <li key={step} className="topic-figure-step">
                    {step}
                    {index < steps.length - 1 && (
                      <span className="topic-figure-arrow" aria-hidden="true" />
                    )}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      ) : (
        <dl className="topic-figure-comparison">
          {visual.rows.map(({ label, steps, sources }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {steps[0]} {sources && renderSources?.(sources)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="topic-figure-note">{children ?? visual.caption}</p>
    </figure>
  )
}

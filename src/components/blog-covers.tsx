import type { CSSProperties, ReactNode } from 'react'
import type {
  BarsCover,
  ConsentCover,
  CoverArt,
  CoverTemplate,
  LayersCover,
  PlayerCover,
} from '#/covers'
import { barShare, coverOf } from '#/covers'
import { RaccoonSvg } from './raccoon-art'
import { order } from './use-reveal'

/**
 * A post's cover on the page: the art of its link preview card (vite/og-art.ts), drawn
 * from the same data in src/covers.ts, but in the site's theme and without the title,
 * which the page already shows. Sizes are in `--u`, a 1200th of the cover's width, so
 * the numbers match the card's pixels and the art scales from a list thumbnail to the
 * full width under a post's title.
 *
 * Only shapes animate (bars grow, links draw, the raccoon looks up), once: at load when
 * the cover is in view, else when it scrolls in. Text never moves, so the first paint
 * holds every word and the cover can't push back the page's largest paint (LCP).
 * Readers who turn motion off see the finished cover. Decoration only: the post says
 * everything the cover shows.
 */

function Dot({ on = false }: { on?: boolean }) {
  return <i className="cv-dot" data-on={on ? 'true' : undefined} />
}

function Bars({ cover }: { cover: BarsCover }) {
  return (
    <div className="cv-col cv-gap-20">
      {cover.charts.map((chart, c) => (
        <div className="cv-panel" key={chart.title}>
          <span className="cv-label">{chart.title}</span>
          {chart.bars.map((bar, i) => (
            <div
              className="cv-bar"
              data-lead={i === 0 ? 'true' : undefined}
              key={bar.name}
              style={order(c * chart.bars.length + i)}
            >
              <span className="cv-bar-name">
                <Dot on={i === 0} />
                {bar.name}
              </span>
              <span className="cv-track">
                <span
                  className="cv-fill"
                  style={{ width: `${barShare(bar, chart.bars) * 100}%` }}
                />
              </span>
              <span className="cv-bar-val">{bar.label}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

function Layers({ cover }: { cover: LayersCover }) {
  return (
    <div className="cv-col">
      {cover.layers.map((layer, i) => (
        <div className="cv-col" key={layer.label}>
          {i > 0 ? (
            <span className="cv-link" style={order(i)}>
              <Dot on />
              <i className="cv-link-line" />
              <Dot on />
            </span>
          ) : null}
          <div className="cv-panel" data-accent={layer.accent ? 'true' : undefined}>
            <span className="cv-label">
              {layer.accent ? <Dot on /> : null}
              {layer.label}
            </span>
            <span className="cv-chips">
              {layer.items.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </span>
          </div>
        </div>
      ))}
    </div>
  )
}

function Consent({ cover }: { cover: ConsentCover }) {
  return (
    <div className="cv-col cv-gap-24">
      <div className="cv-panel cv-consent" data-accent="true">
        <span className="cv-label">
          <Dot on />
          {cover.label}
        </span>
        <span className="cv-question">{cover.question}</span>
        {cover.rows.map((row, i) => (
          <div className="cv-row" key={row.label}>
            <span className="cv-row-text">
              <b>{row.label}</b>
              <small>{row.note}</small>
            </span>
            <span className="cv-switch" style={order(i)}>
              <i />
            </span>
          </div>
        ))}
      </div>
      <div className="cv-row cv-command">
        <span>
          <span className="cv-faint">$</span> {cover.command}
        </span>
        <span className="cv-result">
          <Dot on />
          {cover.result}
        </span>
      </div>
    </div>
  )
}

function Player({ cover }: { cover: PlayerCover }) {
  return (
    <div className="cv-col cv-player-wrap">
      <span className="cv-rec">
        <Dot on />
        {cover.chip}
      </span>
      <div className="cv-player">
        <span className="cv-chapter">{cover.chapter}</span>
        <span className="cv-stat">{cover.stat}</span>
        <span className="cv-quote">{cover.quote}</span>
        <span className="cv-play">
          <svg aria-hidden="true" viewBox="0 0 84 84">
            <path d="M34 27l24 15-24 15z" />
          </svg>
        </span>
        <span className="cv-progress">
          <span
            className="cv-progress-track"
            style={{ '--to': `${cover.progress * 100}%` } as CSSProperties}
          >
            <span className="cv-progress-fill" />
          </span>
          <span className="cv-caption">{cover.caption}</span>
        </span>
      </div>
    </div>
  )
}

// Each template takes only its own data, which the mapped type checks.
const templates: {
  [T in CoverTemplate]: (props: { cover: Extract<CoverArt, { template: T }> }) => ReactNode
} = { bars: Bars, consent: Consent, layers: Layers, player: Player }

function Art({ cover }: { cover: CoverArt }) {
  const Template = templates[cover.template] as (props: { cover: CoverArt }) => ReactNode
  return <Template cover={cover} />
}

/**
 * The cover for the art named `name`, or the bare raccoon for a post without one.
 * `fit` is where it sits: `card` keeps the card's 1200 × 630 shape for the blog lists,
 * `wide` is the lower band under a post's title.
 */
export function PostCoverArt({ name, fit = 'card' }: { name?: string; fit?: 'card' | 'wide' }) {
  const cover = coverOf(name)
  return (
    <div
      aria-hidden="true"
      className="cover"
      // The site's script plays its entrance (`entrances` in src/site-client.ts).
      data-entrance=""
      data-fit={fit}
      data-template={cover?.template ?? 'raccoon'}
    >
      <div className="cv-stage">
        <div className="cv-art">
          <span className="cv-rk">
            <RaccoonSvg />
          </span>
          {cover ? <Art cover={cover} /> : null}
        </div>
      </div>
    </div>
  )
}

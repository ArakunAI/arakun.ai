import type { MDXComponents } from 'mdx/types'
import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { site } from '#/site'
import { SiteLink } from './site-link'

// The components a post can use without importing them. Each one also needs a plain
// Markdown form in vite/blog.ts (asMarkdown), which the build checks, so agents that
// read /blog/<slug> as Markdown get the same facts.

const SCHEME = /^https?:\/\//u

interface RevealHooks<T> {
  /** Called once the figure is in its start state, before it plays. */
  onArm?: (el: T) => void
  /** Called as the figure starts to play. */
  onPlay?: (el: T) => void
  /** Called when the component goes away, to put back what `onArm` changed. */
  onReset?: (el: T) => void
}

/**
 * Plays a figure's entrance once, the first time it scrolls into view. The server renders
 * the finished figure, so it reads right without JavaScript. Only a figure that is off
 * screen at load, for a visitor who allows motion, gets `data-enter="armed"` (its start
 * state in styles.css) and then `"play"`. One already in view never flashes back to empty.
 * `hooks` must keep the same identity between renders: define it outside the component.
 */
function useReveal<T extends HTMLElement>(hooks?: RevealHooks<T>) {
  const ref = useRef<T | null>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return
    }
    const box = el.getBoundingClientRect()
    if (box.top < innerHeight && box.bottom > 0) {
      return
    }
    el.dataset.enter = 'armed'
    hooks?.onArm?.(el)
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return
        }
        seen.disconnect()
        el.dataset.enter = 'play'
        hooks?.onPlay?.(el)
      },
      // Plays once the figure is a fifth of the way up the window, so it is seen playing.
      { rootMargin: '0px 0px -20% 0px' }
    )
    seen.observe(el)
    return () => {
      seen.disconnect()
      delete el.dataset.enter
      hooks?.onReset?.(el)
    }
  }, [hooks])
  return ref
}

/** `--i` for a row's place in a staggered entrance. */
const order = (i: number) => ({ '--i': i }) as CSSProperties

export interface BarChartRow {
  /** Draw this bar in the accent color: the result the chart is about. */
  highlight?: boolean
  label: string
  /** A short aside after the label, such as "121 MiB app-only". */
  note?: string
  value: number
  /** The value as people should read it, such as "309 ms (2.5×)". */
  valueLabel: string
}

/** Horizontal bars, one per row, scaled to `max` (or to the largest value). */
export function BarChart({
  title,
  subtitle,
  max,
  rows,
}: {
  max?: number
  rows: BarChartRow[]
  subtitle?: string
  title: string
}) {
  const top = max ?? Math.max(...rows.map((row) => row.value))
  const ref = useReveal<HTMLElement>()
  return (
    <figure className="bench-chart" ref={ref}>
      <figcaption>
        <span className="bench-chart-title">{title}</span>
        {subtitle ? <span className="bench-chart-sub mono-label">{subtitle}</span> : null}
      </figcaption>
      <div className="bench-bars">
        {rows.map((row, i) => {
          const pct = Math.max(4, Math.min(100, (row.value / top) * 100))
          return (
            <div
              className="bench-row"
              data-highlight={row.highlight ? 'true' : undefined}
              key={row.label}
              style={order(i)}
            >
              <div className="bench-row-head">
                <span className="bench-label">
                  {row.label}
                  {row.note ? <span className="bench-note"> · {row.note}</span> : null}
                </span>
                <span className="bench-val">{row.valueLabel}</span>
              </div>
              <div className="bench-track">
                <div className="bench-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </figure>
  )
}

type CalloutTone = 'note' | 'tip' | 'warning'
const calloutTitle: Record<CalloutTone, string> = { note: 'Note', tip: 'Tip', warning: 'Warning' }

/** A boxed aside: `<Callout tone="tip" title="Try it">…</Callout>`. */
export function Callout({
  tone = 'note',
  title,
  children,
}: {
  children: ReactNode
  title?: string
  tone?: CalloutTone
}) {
  return (
    <aside className="callout" data-tone={tone}>
      <p className="callout-title mono-label">{title ?? calloutTitle[tone]}</p>
      <div className="callout-body">{children}</div>
    </aside>
  )
}

/** A row of headline numbers. Put <Stat> elements inside. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="stat-grid">{children}</div>
}

const NUMBER = /^(?<before>\D*?)(?<digits>\d[\d,]*(?:\.\d+)?)(?<after>.*)$/su
const COUNT_FOR = 1100

/** Splits "2.5× faster" into the text around the number, the number, and how to write it. */
function parseStat(text: string) {
  const groups = NUMBER.exec(text)?.groups
  if (!groups) {
    return null
  }
  const { before, digits, after } = groups
  const value = Number(digits.replaceAll(',', ''))
  const decimals = digits.split('.')[1]?.length ?? 0
  const format = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: digits.includes(','),
  })
  return value > 0 ? { write: (n: number) => `${before}${format.format(n)}${after}`, value } : null
}

/** A stat's number counts up from zero, keeping its unit and decimals. */
const countStat: RevealHooks<HTMLElement> = {
  onArm: (el) => {
    const out = el.querySelector<HTMLElement>('.stat-value')
    const stat = out ? parseStat(out.dataset.value ?? '') : null
    if (out && stat) {
      out.textContent = stat.write(0)
    }
  },
  onPlay: (el) => {
    const out = el.querySelector<HTMLElement>('.stat-value')
    const text = out?.dataset.value ?? ''
    const stat = parseStat(text)
    if (!(out && stat)) {
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_FOR)
      // Ease out, so it slows into the final number, which is always the written text.
      out.textContent = t < 1 ? stat.write(stat.value * (1 - (1 - t) ** 3)) : text
      if (t < 1) {
        requestAnimationFrame(tick)
      }
    }
    requestAnimationFrame(tick)
  },
  onReset: (el) => {
    const out = el.querySelector<HTMLElement>('.stat-value')
    if (out?.dataset.value) {
      out.textContent = out.dataset.value
    }
  },
}

/** One headline number: `<Stat value="309 ms" label="launch into a project" note="2.5× faster" />`. */
export function Stat({ value, label, note }: { label: string; note?: string; value: string }) {
  const ref = useReveal<HTMLDivElement>(countStat)
  return (
    <div className="stat" ref={ref}>
      <span className="stat-value" data-value={value}>
        {value}
      </span>
      <span className="stat-label">{label}</span>
      {note ? <span className="stat-note mono-label">{note}</span> : null}
    </div>
  )
}

/** An image with a caption. Put the file under public/blog/<slug>/. */
export function Figure({
  src,
  alt,
  caption,
  width,
  height,
  wide,
  breakout = wide ? 'wide' : undefined,
}: {
  alt: string
  /** Run wider than the text: `wide` up to about 1080px, `full` to the window's edges. */
  breakout?: 'wide' | 'full'
  caption?: string
  /** The image's size in pixels, so the page does not jump while it loads. */
  height: number
  src: string
  width: number
  /** The same as `breakout="wide"`, kept for posts that use it. */
  wide?: boolean
}) {
  return (
    <figure className="blog-figure" data-breakout={breakout}>
      <img
        alt={alt}
        decoding="async"
        height={height}
        loading="lazy"
        src={src}
        suppressHydrationWarning
        width={width}
      />
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}

/** Pairs each entry with a key from its text, numbering repeats ("git", "git-2"), so two equal labels don't share a key. */
function keyed<T>(entries: T[], text: (entry: T) => string) {
  const seen = new Map<string, number>()
  return entries.map((entry) => {
    const base = text(entry)
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return { entry, key: count === 1 ? base : `${base}-${count}` }
  })
}

export interface FlowStep {
  /** Draw this step in the accent color: the one the text is about. */
  highlight?: boolean
  label: string
  /** A short line under the label, such as "one JSON line each way". */
  note?: string
}

/** The arrow between two steps. It points right, and down when the steps stack. */
function FlowArrow() {
  return (
    <svg
      aria-hidden="true"
      className="flow-arrow"
      fill="none"
      height="12"
      viewBox="0 0 20 12"
      width="20"
    >
      <path
        d="M0 6h18M13 1l5 5-5 5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  )
}

/** Steps that follow each other, joined by arrows: `<Flow title="…" steps={[{ label: "…" }]} />`. */
export function Flow({
  title,
  caption,
  steps,
}: {
  caption?: string
  steps: FlowStep[]
  title: string
}) {
  const ref = useReveal<HTMLElement>()
  return (
    <figure className="diagram" data-kind="flow" ref={ref}>
      <figcaption>
        <span className="diagram-title">{title}</span>
        {caption ? <span className="diagram-caption">{caption}</span> : null}
      </figcaption>
      <ol className="flow-steps">
        {keyed(steps, (step) => step.label).map(({ entry: step, key }, index) => (
          <li className="flow-step" key={key} style={order(index)}>
            {index > 0 ? <FlowArrow /> : null}
            <div className="flow-box" data-highlight={step.highlight ? 'true' : undefined}>
              <span className="flow-label">{step.label}</span>
              {step.note ? <span className="flow-note">{step.note}</span> : null}
            </div>
          </li>
        ))}
      </ol>
    </figure>
  )
}

export interface LayerRow {
  /** Draw this layer in the accent color: the one the text is about. */
  highlight?: boolean
  items: string[]
  label: string
}

/** Layers stacked top to bottom, each with the parts it holds: `<Layers title="…" rows={[…]} />`. */
export function Layers({
  title,
  caption,
  rows,
}: {
  caption?: string
  rows: LayerRow[]
  title: string
}) {
  const ref = useReveal<HTMLElement>()
  return (
    <figure className="diagram" data-kind="layers" ref={ref}>
      <figcaption>
        <span className="diagram-title">{title}</span>
        {caption ? <span className="diagram-caption">{caption}</span> : null}
      </figcaption>
      <div className="layers">
        {keyed(rows, (row) => row.label).map(({ entry: row, key }, index) => (
          // Built from the bottom up, like a stack.
          <div
            className="layer"
            data-highlight={row.highlight ? 'true' : undefined}
            key={key}
            style={order(rows.length - 1 - index)}
          >
            <span className="layer-label mono-label">{row.label}</span>
            <ul className="layer-items">
              {keyed(row.items, (item) => item).map(({ entry: item, key: itemKey }) => (
                <li key={itemKey}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </figure>
  )
}

/**
 * Wraps a Markdown table. `highlight={2}` marks the second column as the result
 * the table is about. Leave a blank line after the opening tag and before the closing one.
 */
/** Numbers the rows of the Markdown table inside, which the post writes, for the stagger. */
const orderRows: RevealHooks<HTMLElement> = {
  onArm: (el) => {
    const rows = el.querySelectorAll<HTMLElement>('tbody tr')
    el.style.setProperty('--n', String(rows.length))
    for (const [i, row] of [...rows].entries()) {
      row.style.setProperty('--i', String(i))
    }
  },
}

export function DataTable({ highlight, children }: { children: ReactNode; highlight?: number }) {
  const ref = useReveal<HTMLDivElement>(orderRows)
  return (
    <div className="bench-data" data-highlight={highlight} ref={ref}>
      {children}
    </div>
  )
}

/** A link to an Arakun release on GitHub: `<Release version="v0.18.1" />`. */
export function Release({ version }: { version: string }) {
  return (
    <a href={`${site.releasesUrl}/tag/${version}`} rel="noopener" target="_blank">
      {site.name} {version}
    </a>
  )
}

const WIDGETS_URL = 'https://platform.x.com/widgets.js'
const STATUS_ID = /\/status\/(?<id>\d+)/u

interface XWidgets {
  widgets: {
    createTweet: (
      id: string,
      target: HTMLElement,
      options: { align?: string; dnt?: boolean; theme?: string }
    ) => Promise<HTMLElement | undefined>
  }
}

let widgets: Promise<XWidgets> | undefined
/** Loads X's embed script once, the first time a reader asks for a post. */
function loadWidgets() {
  widgets ??= new Promise<XWidgets>((resolve, reject) => {
    const script = document.createElement('script')
    script.async = true
    script.src = WIDGETS_URL
    script.onload = () => {
      const { twttr } = window as unknown as { twttr?: XWidgets }
      if (twttr) {
        resolve(twttr)
      } else {
        reject(new Error('X embed script has no twttr'))
      }
    }
    script.onerror = () => reject(new Error('X embed script failed to load'))
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    widgets = undefined
    throw error
  })
  return widgets
}

/**
 * A post on X, such as one with a video:
 * `<XPost url="…" author="…" handle="…" date="…" avatar="/blog/authors/…">text</XPost>`.
 * It shows the post's text and a play frame first. X's script loads only when the reader presses
 * play: X can track whoever loads it, so the reader chooses, and the privacy page says so.
 */
export function XPost({
  url,
  author,
  handle,
  date,
  avatar,
  action = 'Show the post from X',
  children,
}: {
  /** The button's label, such as "Play the video from X". */
  action?: string
  author: string
  /** A square image under public/. Without one the card shows the author's initial. */
  avatar?: string
  children: ReactNode
  /** As people should read it, such as "November 30, 2026". */
  date: string
  /** Without the @. */
  handle: string
  url: string
}) {
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const slot = useRef<HTMLDivElement | null>(null)
  const id = STATUS_ID.exec(url)?.groups?.id
  const label = state === 'loading' ? 'Loading the player…' : action

  const show = async () => {
    const target = slot.current
    if (!(id && target) || state === 'loading') {
      return
    }
    setState('loading')
    try {
      const twttr = await loadWidgets()
      const theme = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
      const embed = await twttr.widgets.createTweet(id, target, {
        align: 'center',
        dnt: true,
        theme,
      })
      if (embed) {
        setState('ready')
        // The button the reader pressed goes away with the card, so focus moves to the post.
        target.focus()
      } else {
        setState('failed')
      }
    } catch {
      setState('failed')
    }
  }

  return (
    <figure className="x-post" data-state={state}>
      <div className="x-post-slot" ref={slot} tabIndex={-1} />
      {state === 'ready' ? null : (
        <div className="x-post-card">
          <header className="x-post-head">
            {avatar ? (
              <img alt="" className="x-post-avatar" height={40} src={avatar} width={40} />
            ) : (
              <span aria-hidden="true" className="x-post-avatar">
                {author.charAt(0)}
              </span>
            )}
            <p className="x-post-by">
              <span className="x-post-author">{author}</span>
              <span className="mono-label">@{handle}</span>
            </p>
            <XMark />
          </header>
          <blockquote className="x-post-text">{children}</blockquote>
          {id ? (
            <button
              aria-busy={state === 'loading'}
              className="x-post-stage"
              onClick={show}
              type="button"
            >
              <span className="x-post-play">
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
                </svg>
              </span>
              <span className="x-post-action">{label}</span>
              <span className="x-post-note">
                {state === 'failed'
                  ? 'It did not load. Try again, or open it on X.'
                  : 'This loads X’s player, which X may use to track you.'}
              </span>
            </button>
          ) : null}
          <footer className="x-post-foot">
            <time className="mono-label">{date}</time>
            <a href={url} rel="noopener" target="_blank">
              Open on X <span aria-hidden="true">↗</span>
            </a>
          </footer>
        </div>
      )}
    </figure>
  )
}

/** X's logo, drawn as a mark so the card says where the post lives. */
function XMark() {
  return (
    <svg aria-hidden="true" className="x-post-mark" viewBox="0 0 24 24">
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.18h1.7L7.4 4.72H5.58l11.09 14.46Z" />
    </svg>
  )
}

/** Code blocks get a label with their language: ```sh shows "sh". */
function Pre({ children, ...props }: ComponentProps<'pre'>) {
  const className = (children as { props?: { className?: string } }).props?.className ?? ''
  const lang = className.replace('language-', '')
  return (
    <div className="blog-code-wrap">
      {lang && lang !== 'text' ? <span className="blog-code-lang mono-label">{lang}</span> : null}
      <pre className="blog-code" {...props}>
        {children}
      </pre>
    </div>
  )
}

/**
 * Headings get a "#" link to themselves, so a reader can share a section. It sits
 * beside the text, not around it, so a link in the heading is never inside another.
 */
function anchored(Tag: 'h2' | 'h3') {
  return function Heading({ id, children, ...props }: ComponentProps<'h2'>) {
    return (
      <Tag className="anchored" id={id} {...props}>
        {id ? (
          <a aria-label="Link to this section" className="heading-anchor" href={`#${id}`}>
            #
          </a>
        ) : null}
        {children}
      </Tag>
    )
  }
}

const siteOrigin = new URL(site.url).origin
/** Whether a link leaves the site. Compares origins, so arakun.dev.example.com counts as another site. */
function isExternal(href: string) {
  if (!SCHEME.test(href)) {
    return false
  }
  try {
    return new URL(href).origin !== siteOrigin
  } catch {
    return true
  }
}

/** Links to other sites open in a new tab; links on this site stay in it. */
function Anchor({ href = '', ...props }: ComponentProps<'a'>) {
  return isExternal(href) ? (
    <a href={href} rel="noopener" target="_blank" {...props} />
  ) : (
    <SiteLink href={href} {...props} />
  )
}

/** A bare Markdown table scrolls sideways on a narrow screen instead of breaking the layout. */
function Table(props: ComponentProps<'table'>) {
  return (
    <div className="bench-table-wrap">
      <table className="bench-table" {...props} />
    </div>
  )
}

export const mdxComponents: MDXComponents = {
  a: Anchor,
  h2: anchored('h2'),
  h3: anchored('h3'),
  pre: Pre,
  table: Table,
  BarChart,
  Callout,
  DataTable,
  Figure,
  Flow,
  Layers,
  Release,
  Stat,
  StatGrid,
  XPost,
}

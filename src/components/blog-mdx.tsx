import type { MDXComponents } from 'mdx/types'
import type { ComponentProps, ComponentType, ReactNode } from 'react'
import { lazy, Suspense, useRef, useState } from 'react'
import type * as Figures from '#/components/blog-figures'
import { HlsPlayer } from '#/components/hls-player'
import type { RevealHooks } from '#/components/use-reveal'
import { order, useReveal } from '#/components/use-reveal'
import { m } from '#/paraglide/messages'
import { site } from '#/site'
import { SiteLink } from './site-link'

// The components a post can use without importing them. Each one also needs a plain
// Markdown form in vite/blog.ts (asMarkdown), which the build checks, so agents that
// read /blog/<slug> as Markdown get the same facts.

const SCHEME = /^https?:\/\//u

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
const calloutTitle: Record<CalloutTone, () => string> = {
  note: m.blog_callout_note,
  tip: m.blog_callout_tip,
  warning: m.blog_callout_warning,
}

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
      <p className="callout-title mono-label">{title ?? calloutTitle[tone]()}</p>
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

/**
 * An image that opens full size in a dialog when clicked, so a capture's small text can be
 * read. The dialog closes with Escape, a click anywhere or its button. With `light`, each
 * theme shows its own capture, in the page and in the dialog.
 */
function Zoomable({
  src,
  light,
  alt,
  width,
  height,
}: {
  alt: string
  height: number
  light?: string
  src: string
  width: number
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  // A hidden lazy image is never fetched, so each reader loads only their theme's capture.
  const sources = light
    ? [
        { theme: 'only-dark', url: src },
        { theme: 'only-light', url: light },
      ]
    : [{ theme: undefined, url: src }]
  const images = (shown: string) =>
    sources.map(({ theme, url }) => (
      <img
        alt={shown}
        className={theme}
        decoding="async"
        height={height}
        key={url}
        loading="lazy"
        src={url}
        suppressHydrationWarning
        width={width}
      />
    ))
  return (
    <>
      <button
        aria-label={m.blog_zoom_in({ alt })}
        className="zoom"
        onClick={() => dialog.current?.showModal()}
        type="button"
      >
        {images(alt)}
      </button>
      <dialog
        aria-label={alt}
        className="zoom-dialog"
        onClick={() => dialog.current?.close()}
        onKeyDown={(event) => event.key === 'Enter' && dialog.current?.close()}
        ref={dialog}
      >
        {images('')}
        <button className="zoom-close mono-label" type="button">
          {m.blog_zoom_close()}
        </button>
      </dialog>
    </>
  )
}

/** An image with a caption. Put the file under public/blog/<slug>/. */
export function Figure({
  src,
  light,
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
  /** The same capture in the light theme; `src` is then the dark one. Both need the same size. */
  light?: string
  src: string
  width: number
  /** The same as `breakout="wide"`, kept for posts that use it. */
  wide?: boolean
}) {
  return (
    <figure className="blog-figure" data-breakout={breakout}>
      <Zoomable alt={alt} height={height} light={light} src={src} width={width} />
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
  action = m.blog_x_show(),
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
  const label = state === 'loading' ? m.blog_x_loading() : action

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
                {state === 'failed' ? m.blog_x_failed() : m.blog_x_tracking()}
              </span>
            </button>
          ) : null}
          <footer className="x-post-foot">
            <time className="mono-label">{date}</time>
            <a href={url} rel="noopener" target="_blank">
              {m.blog_x_open()} <span aria-hidden="true">↗</span>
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
          <a aria-label={m.blog_heading_link()} className="heading-anchor" href={`#${id}`}>
            #
          </a>
        ) : null}
        {children}
      </Tag>
    )
  }
}

const siteOrigin = new URL(site.url).origin
/** Whether a link leaves the site. Compares origins, so arakun.ai.example.com counts as another site. */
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

let figures: typeof Figures | undefined

/**
 * Loads the code of AppMock, Terminal and the other figures. Only a post that uses one
 * needs it, so the post route calls this for such a post (`figures` in its metadata).
 */
export const loadFigures = () =>
  import('#/components/blog-figures').then((module) => {
    figures = module
    return module
  })

const lazyFigures = {
  AppMock: lazy(() => loadFigures().then((module) => ({ default: module.AppMock }))),
  BeforeAfter: lazy(() => loadFigures().then((module) => ({ default: module.BeforeAfter }))),
  Tabs: lazy(() => loadFigures().then((module) => ({ default: module.Tabs }))),
  Terminal: lazy(() => loadFigures().then((module) => ({ default: module.Terminal }))),
  Video: lazy(() => loadFigures().then((module) => ({ default: module.Video }))),
}

/**
 * A figure that renders at once when `loadFigures` has run, as the route's loader does.
 * A page React hydrates before then keeps the server's markup until the code arrives.
 * The Suspense is there in both cases, so the server's markup and the client's match.
 */
function FigureSlot({ name, props }: { name: keyof typeof lazyFigures; props: object }) {
  const Ready = (figures?.[name] ?? lazyFigures[name]) as ComponentType<object>
  return (
    <Suspense>
      <Ready {...props} />
    </Suspense>
  )
}

const AppMock = (props: ComponentProps<typeof Figures.AppMock>) => (
  <FigureSlot name="AppMock" props={props} />
)
const BeforeAfter = (props: ComponentProps<typeof Figures.BeforeAfter>) => (
  <FigureSlot name="BeforeAfter" props={props} />
)
const Tabs = (props: ComponentProps<typeof Figures.Tabs>) => (
  <FigureSlot name="Tabs" props={props} />
)
const Terminal = (props: ComponentProps<typeof Figures.Terminal>) => (
  <FigureSlot name="Terminal" props={props} />
)
const Video = (props: ComponentProps<typeof Figures.Video>) => (
  <FigureSlot name="Video" props={props} />
)

export const mdxComponents: MDXComponents = {
  a: Anchor,
  h2: anchored('h2'),
  h3: anchored('h3'),
  pre: Pre,
  table: Table,
  AppMock,
  BarChart,
  BeforeAfter,
  Callout,
  DataTable,
  Figure,
  Flow,
  HlsPlayer,
  Layers,
  Release,
  Stat,
  StatGrid,
  XPost,
  Tabs,
  Terminal,
  Video,
}

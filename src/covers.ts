import { site } from './site.ts'

/**
 * What each post's cover shows. A post names its cover with `cover: <name>` in its
 * frontmatter. Two renderers draw the same data: vite/og-art.ts the dark link preview
 * card (Satori), and src/components/blog-covers.tsx the cover on the page, which follows
 * the theme and animates once. Both read only this file, so they can't drift apart.
 *
 * A cover is a template and its data. A new post can reuse a template with its own data,
 * or add a template: a type here, a drawing in each renderer.
 *
 * Imported by the Vite config too (vite/og-art.ts), so it imports with relative paths only.
 */

export interface CoverBar {
  /** The value as people should read it. */
  label: string
  name: string
  value: number
}

/** Results as bars, one chart per measure. The first bar in each is ours, in amber. */
export interface BarsCover {
  charts: { bars: CoverBar[]; title: string }[]
  template: 'bars'
}

/** A stack of layers joined by links. One layer is the accent: the thing the post is about. */
export interface LayersCover {
  layers: { accent?: boolean; items: string[]; label: string }[]
  template: 'layers'
}

/** A question with every switch off, then the command that turns it all off. */
export interface ConsentCover {
  command: string
  label: string
  question: string
  /** What the command leads to, beside it. */
  result: string
  rows: { label: string; note: string }[]
  template: 'consent'
}

/** A paused video of a talk, on one slide. */
export interface PlayerCover {
  /** The small text under the progress bar, on the right. */
  caption: string
  chapter: string
  chip: string
  /** How far the playhead is, from 0 to 1. */
  progress: number
  quote: string
  /** The big number on the slide. */
  stat: string
  template: 'player'
}

export type CoverArt = BarsCover | LayersCover | ConsentCover | PlayerCover
export type CoverTemplate = CoverArt['template']

const { host } = new URL(site.url)

export const covers = {
  /** "How Arakun works": the app's three layers, the core lit. */
  architecture: {
    template: 'layers',
    layers: [
      { label: 'Window', items: ['rail', 'tabs', 'sessions', 'dock'] },
      { label: 'arakun-core', items: ['agent', 'terminal', 'git', 'browser'], accent: true },
      { label: 'Child processes', items: ['agents', 'shells', 'git', 'Chromium'] },
    ],
  },
  /** "How to review parallel coding agents": three tickets, each with its own worktree and branch. */
  'review-diffs': {
    template: 'layers',
    layers: [
      { label: 'Sessions', items: ['parser crash', 'flaky tests', 'csv export'] },
      { label: 'Worktrees', items: ['app-parser', 'app-tests', 'app-export'], accent: true },
      { label: 'Branches', items: ['fix/parser', 'fix/tests', 'feat/csv'] },
    ],
  },
  /** "How and when to use a swarm": you, the captain, and the workers it starts. */
  swarm: {
    template: 'layers',
    layers: [
      { label: 'You', items: ['the goal', 'answers', 'review'] },
      { label: 'Captain', items: ['splits', 'starts', 'checks'], accent: true },
      { label: 'Workers', items: ['endpoint', 'button', 'help page'] },
    ],
  },
  /** "We don't want your passwords": what you save, what Arakun's cloud holds, and who opens it. */
  keychain: {
    template: 'layers',
    layers: [
      { label: 'You save', items: ['Stripe key', 'npm token', 'Sentry token'] },
      { label: 'Our cloud sees', items: ['***************************'], accent: true },
      { label: 'Your devices open it', items: ['laptop', 'desktop', 'phone'] },
    ],
  },
  /** "Arakun vs T3 Code vs Orca": the numbers in the post's summary table, rounded the way its stats print them. */
  benchmark: {
    template: 'bars',
    charts: [
      {
        title: 'Launch into a project',
        bars: [
          { name: 'Arakun', label: '309 ms', value: 309 },
          { name: 'T3 Code', label: '779 ms', value: 778.5 },
          { name: 'Orca', label: '1,451 ms', value: 1451.2 },
        ],
      },
      {
        title: 'Memory, 10 terminals',
        bars: [
          { name: 'Arakun', label: '136 MiB', value: 135.9 },
          { name: 'T3 Code', label: '912 MiB', value: 911.6 },
          { name: 'Orca', label: '996 MiB', value: 995.8 },
        ],
      },
    ],
  },
  /** "PostHog Community Demo Day": the talk, paused on the slide with the 148 check-ins. */
  'demo-day': {
    template: 'player',
    chip: 'Recording · Demo Day',
    chapter: 'Chapter 2 · The problem',
    stat: '148×',
    quote: '“How’s it going?”',
    progress: 0.22,
    caption: host,
  },
  /** "What Arakun sends home": the first-launch question with both switches off. */
  telemetry: {
    template: 'consent',
    label: 'First launch',
    question: 'Send crash reports and usage counts?',
    rows: [
      { label: 'Crash reports', note: 'off until you say yes' },
      { label: 'Usage counts', note: 'off until you say yes' },
    ],
    command: 'export DO_NOT_TRACK=1',
    result: '0 events',
  },
} satisfies Record<string, CoverArt>

export type CoverName = keyof typeof covers
export const coverNames = Object.keys(covers) as CoverName[]

export const coverOf = (name: string | undefined): CoverArt | undefined =>
  name && Object.hasOwn(covers, name) ? covers[name as CoverName] : undefined

/** Each bar's length as a share of the longest in its chart, at least 3% so a tiny one still shows. */
export const barShare = (bar: CoverBar, bars: CoverBar[]) =>
  Math.max(0.03, bar.value / Math.max(...bars.map((b) => b.value)))

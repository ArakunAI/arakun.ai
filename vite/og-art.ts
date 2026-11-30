/**
 * Cover art for blog posts. A post picks one with `cover: <name>` in its
 * frontmatter, and vite/og.ts draws it on the right of the post's card in
 * place of the large raccoon. The card is the post's cover on the blog and its
 * link preview, so the art is always on the dark card.
 */

export interface Node {
  props: Record<string, unknown>
  type: string
}

export const el = (
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  props: Record<string, unknown> = {}
): Node => ({
  type,
  props: { style, children, ...props },
})

// Brandbook tokens, dark only: link previews can't follow light or dark mode.
export const color = {
  ground: '#0b0b0b',
  raised: '#161616',
  line: '#1f1f1f',
  lineStrong: '#2b2b2b',
  text: '#f2f2f2',
  muted: '#a3a3a3',
  faint: '#737373',
  amber: '#ffb547',
}

export interface ArtAssets {
  /** The bare raccoon as a data URL. Its viewBox is 184 × 144. */
  raccoon: string
}

function chip(text: string, accent: boolean) {
  return el(
    'div',
    {
      display: 'flex',
      padding: '6px 12px',
      fontFamily: 'Geist Mono',
      fontSize: 17,
      color: accent ? color.amber : color.text,
      background: accent ? 'rgba(255, 181, 71, 0.08)' : color.raised,
      border: `1px solid ${accent ? 'rgba(255, 181, 71, 0.35)' : color.lineStrong}`,
      borderRadius: 6,
    },
    text
  )
}

function band(label: string, items: string[], accent = false) {
  return el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      padding: '18px 22px',
      background: color.ground,
      border: `${accent ? 2 : 1}px solid ${accent ? color.amber : color.lineStrong}`,
      borderRadius: 14,
      boxShadow: accent ? '0 0 48px rgba(255, 181, 71, 0.18)' : 'none',
    },
    [
      el(
        'div',
        {
          fontFamily: 'Geist Mono',
          fontSize: 15,
          letterSpacing: 1.8,
          textTransform: 'uppercase',
          color: accent ? color.amber : color.faint,
        },
        label
      ),
      el(
        'div',
        { display: 'flex', flexWrap: 'wrap', gap: 8 },
        items.map((item) => chip(item, accent))
      ),
    ]
  )
}

/** Dots every 28 px that fade out toward the left edge, as an SVG data URL. */
function dotGrid(width: number, height: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><pattern id="d" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="14" cy="14" r="1.5" fill="${color.lineStrong}"/></pattern><linearGradient id="f"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.35" stop-color="#fff"/></linearGradient><mask id="m"><rect width="100%" height="100%" fill="url(#f)"/></mask></defs><rect width="100%" height="100%" fill="url(#d)" mask="url(#m)"/></svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

/** A short amber link between two bands, with a dot at each end. */
function link() {
  const dot = el('div', {
    width: 8,
    height: 8,
    borderRadius: 4,
    background: color.amber,
  })
  return el('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', height: 30 }, [
    dot,
    el('div', { width: 2, flexGrow: 1, background: color.amber, opacity: 0.6 }),
    dot,
  ])
}

/** "How Arakun works": the app's three layers, with the raccoon sitting on top of the stack. */
function architecture(assets: ArtAssets): Node {
  const left = 640
  const width = 500
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex' },
    [
      // A faint dot grid behind the stack, so the right half reads as a drawing board.
      // An SVG pattern, since satori does not repeat CSS backgrounds.
      el('img', { position: 'absolute', left: 600, top: 0, width: 600, height: 630 }, undefined, {
        src: dotGrid(600, 630),
        width: 600,
        height: 630,
      }),
      el(
        'img',
        { position: 'absolute', left: left + width - 190, top: 38, width: 166, height: 130 },
        undefined,
        { src: assets.raccoon, width: 166, height: 130 }
      ),
      el(
        'div',
        {
          position: 'absolute',
          left,
          top: 150,
          width,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
        },
        [
          band('Window', ['rail', 'tabs', 'sessions', 'dock']),
          link(),
          band('arakun-core', ['agent', 'terminal', 'git', 'browser'], true),
          link(),
          band('Child processes', ['agents', 'shells', 'git', 'Chromium']),
        ]
      ),
    ]
  )
}

interface Bar {
  /** The value as people should read it. */
  label: string
  name: string
  value: number
}

/** One result: a mono title, then a bar per app scaled to the longest, Arakun's first and in amber. */
function results(title: string, bars: Bar[]) {
  const top = Math.max(...bars.map((bar) => bar.value))
  return el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      padding: '18px 22px',
      background: color.ground,
      border: `1px solid ${color.lineStrong}`,
      borderRadius: 14,
    },
    [
      el(
        'div',
        {
          fontFamily: 'Geist Mono',
          fontSize: 15,
          letterSpacing: 1.8,
          textTransform: 'uppercase',
          color: color.faint,
        },
        title
      ),
      ...bars.map((bar, i) => {
        const lead = i === 0
        return el('div', { display: 'flex', alignItems: 'center', gap: 14, height: 24 }, [
          el(
            'div',
            {
              width: 92,
              fontSize: 19,
              fontWeight: lead ? 600 : 400,
              color: lead ? color.text : color.muted,
            },
            bar.name
          ),
          el(
            'div',
            { display: 'flex', flexGrow: 1, height: 12, borderRadius: 6, background: color.line },
            [
              el('div', {
                width: `${Math.max(3, (bar.value / top) * 100)}%`,
                height: 12,
                borderRadius: 6,
                background: lead ? color.amber : '#4a4a4a',
                boxShadow: lead ? '0 0 18px rgba(255, 181, 71, 0.35)' : 'none',
              }),
            ]
          ),
          el(
            'div',
            {
              width: 94,
              display: 'flex',
              justifyContent: 'flex-end',
              fontSize: 19,
              fontWeight: 600,
              color: lead ? color.amber : color.muted,
            },
            bar.label
          ),
        ])
      }),
    ]
  )
}

/** "Arakun vs T3 Code vs Orca": the post's headline results as bars, the raccoon on top. */
function benchmark(assets: ArtAssets): Node {
  const left = 640
  const width = 500
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex' },
    [
      el('img', { position: 'absolute', left: 600, top: 0, width: 600, height: 630 }, undefined, {
        src: dotGrid(600, 630),
        width: 600,
        height: 630,
      }),
      el(
        'img',
        { position: 'absolute', left: left + width - 190, top: 38, width: 166, height: 130 },
        undefined,
        { src: assets.raccoon, width: 166, height: 130 }
      ),
      el(
        'div',
        {
          position: 'absolute',
          left,
          top: 150,
          width,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        },
        // The numbers in the post's summary table, rounded the way its stats print them.
        [
          results('Launch into a project', [
            { name: 'Arakun', label: '309 ms', value: 309 },
            { name: 'T3 Code', label: '779 ms', value: 778.5 },
            { name: 'Orca', label: '1,451 ms', value: 1451.2 },
          ]),
          results('Memory, 10 terminals', [
            { name: 'Arakun', label: '136 MiB', value: 135.9 },
            { name: 'T3 Code', label: '912 MiB', value: 911.6 },
            { name: 'Orca', label: '996 MiB', value: 995.8 },
          ]),
        ]
      ),
    ]
  )
}

/** An off switch: a grey track with the knob on the left. */
function offSwitch() {
  return el(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      width: 52,
      height: 30,
      padding: 4,
      borderRadius: 15,
      background: color.line,
      border: `1px solid ${color.lineStrong}`,
    },
    [el('div', { width: 20, height: 20, borderRadius: 10, background: color.faint })]
  )
}

function consentRow(label: string, note: string) {
  return el(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 18px',
      background: color.raised,
      border: `1px solid ${color.lineStrong}`,
      borderRadius: 10,
    },
    [
      el('div', { display: 'flex', flexDirection: 'column', gap: 4 }, [
        el('div', { fontSize: 20, fontWeight: 600, color: color.text }, label),
        el('div', { fontFamily: 'Geist Mono', fontSize: 14, color: color.faint }, note),
      ]),
      offSwitch(),
    ]
  )
}

/** "What Arakun sends home": the first-launch question with both switches off, the raccoon peeking over it. */
function telemetry(assets: ArtAssets): Node {
  const left = 640
  const width = 500
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex' },
    [
      el('img', { position: 'absolute', left: 600, top: 0, width: 600, height: 630 }, undefined, {
        src: dotGrid(600, 630),
        width: 600,
        height: 630,
      }),
      el(
        'img',
        { position: 'absolute', left: left + width - 190, top: 38, width: 166, height: 130 },
        undefined,
        { src: assets.raccoon, width: 166, height: 130 }
      ),
      el(
        'div',
        {
          position: 'absolute',
          left,
          top: 150,
          width,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          padding: '22px 22px 20px',
          background: color.ground,
          border: `2px solid ${color.amber}`,
          borderRadius: 14,
          boxShadow: '0 0 48px rgba(255, 181, 71, 0.18)',
        },
        [
          el(
            'div',
            {
              fontFamily: 'Geist Mono',
              fontSize: 15,
              letterSpacing: 1.8,
              textTransform: 'uppercase',
              color: color.amber,
            },
            'First launch'
          ),
          el(
            'div',
            { fontSize: 25, fontWeight: 600, color: color.text, marginBottom: 4 },
            'Send crash reports and usage counts?'
          ),
          consentRow('Crash reports', 'off until you say yes'),
          consentRow('Usage counts', 'off until you say yes'),
        ]
      ),
      // The one-line way out, under the dialog.
      el(
        'div',
        {
          position: 'absolute',
          left,
          top: 486,
          width,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 22px',
          background: color.raised,
          border: `1px solid ${color.lineStrong}`,
          borderRadius: 10,
          fontFamily: 'Geist Mono',
          fontSize: 19,
        },
        [
          el('div', { display: 'flex', gap: 12 }, [
            el('span', { color: color.faint }, '$'),
            el('span', { color: color.text }, 'export DO_NOT_TRACK=1'),
          ]),
          el('span', { color: color.amber }, '0 events'),
        ]
      ),
    ]
  )
}

/** An SVG as a data URL, for shapes satori can't draw with boxes. */
const svgUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

/** "PostHog Community Demo Day": the talk as a paused video, on the slide with the 148 check-ins. */
function demoDay(assets: ArtAssets): Node {
  const left = 640
  const width = 500
  const top = 168
  const height = 304
  const play = svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84"><circle cx="42" cy="42" r="41" fill="${color.amber}"/><path d="M34 27l24 15-24 15z" fill="${color.ground}"/></svg>`
  )
  const mono = { fontFamily: 'Geist Mono', letterSpacing: 1.8, textTransform: 'uppercase' }
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex' },
    [
      el('img', { position: 'absolute', left: 600, top: 0, width: 600, height: 630 }, undefined, {
        src: dotGrid(600, 630),
        width: 600,
        height: 630,
      }),
      el(
        'img',
        { position: 'absolute', left: left + width - 196, top: top - 118, width: 166, height: 130 },
        undefined,
        { src: assets.raccoon, width: 166, height: 130 }
      ),
      // The recording chip, above the player on the left.
      el(
        'div',
        {
          ...mono,
          position: 'absolute',
          left,
          top: top - 52,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 14px',
          fontSize: 15,
          color: color.amber,
          background: 'rgba(255, 181, 71, 0.08)',
          border: '1px solid rgba(255, 181, 71, 0.35)',
          borderRadius: 999,
        },
        [
          el('div', { width: 9, height: 9, borderRadius: 5, background: color.amber }),
          'Recording · Demo Day',
        ]
      ),
      // The player: the slide, the play button and the progress bar.
      el(
        'div',
        {
          position: 'absolute',
          left,
          top,
          width,
          height,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          boxSizing: 'border-box',
          padding: '0 36px',
          background: color.ground,
          border: `2px solid ${color.amber}`,
          borderRadius: 14,
          boxShadow: '0 0 48px rgba(255, 181, 71, 0.18)',
        },
        [
          el(
            'div',
            { ...mono, position: 'absolute', left: 36, top: 26, fontSize: 13, color: color.faint },
            'Chapter 2 · The problem'
          ),
          el(
            'div',
            {
              fontSize: 104,
              fontWeight: 600,
              color: color.amber,
              lineHeight: 1,
              letterSpacing: -3,
            },
            '148×'
          ),
          el(
            'div',
            { fontSize: 34, fontWeight: 600, color: color.text, marginTop: 12 },
            '“How’s it going?”'
          ),
          el(
            'img',
            { position: 'absolute', right: 36, top: (height - 84) / 2 - 6, width: 84, height: 84 },
            undefined,
            { src: play, width: 84, height: 84 }
          ),
          el(
            'div',
            {
              position: 'absolute',
              left: 36,
              right: 36,
              bottom: 24,
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            },
            [
              el(
                'div',
                {
                  display: 'flex',
                  flexGrow: 1,
                  height: 4,
                  borderRadius: 2,
                  background: color.lineStrong,
                },
                el('div', { width: '22%', height: 4, borderRadius: 2, background: color.amber })
              ),
              el(
                'div',
                { fontFamily: 'Geist Mono', fontSize: 14, color: color.muted },
                'arakun.dev'
              ),
            ]
          ),
        ]
      ),
    ]
  )
}

export const arts: Record<string, (assets: ArtAssets) => Node> = {
  architecture,
  benchmark,
  'demo-day': demoDay,
  telemetry,
}
export const artNames = Object.keys(arts)

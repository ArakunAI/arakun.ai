/**
 * Cover art for blog posts. A post picks one with `cover: <name>` in its
 * frontmatter, and vite/og.ts draws it on the stage of the post's card in
 * place of the large raccoon. The card is the post's cover on the blog and its
 * link preview, so the art is always on the dark card.
 */

import type { ArtAssets, Node } from './og-kit'
import {
  amberGlow,
  chip,
  color,
  dot,
  el,
  glowSpot,
  img,
  mono,
  onStage,
  panel,
  panelLabel,
  stage,
  svgUrl,
} from './og-kit'

export type { ArtAssets, Node } from './og-kit'

function band(label: string, items: string[], accent = false) {
  return panel(
    [
      el('div', { display: 'flex', alignItems: 'center', gap: 10 }, [
        ...(accent ? [dot(true)] : []),
        panelLabel(label, accent),
      ]),
      el(
        'div',
        { display: 'flex', flexWrap: 'wrap', gap: 8 },
        items.map((item) => chip(item, accent))
      ),
    ],
    { accent }
  )
}

/** A short amber link between two bands, with a lit dot at each end. */
function link() {
  return el('div', { display: 'flex', flexDirection: 'column', alignItems: 'center', height: 30 }, [
    dot(true),
    el('div', { width: 2, flexGrow: 1, background: color.amber, opacity: 0.6 }),
    dot(true),
  ])
}

/** "How Arakun works": the app's three layers, with the raccoon sitting on top of the stack. */
function architecture(assets: ArtAssets): Node {
  return onStage(assets, [
    glowSpot(stage.left + stage.width / 2, 343, 300),
    el(
      'div',
      {
        position: 'absolute',
        left: stage.left,
        top: 150,
        width: stage.width,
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
  ])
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
  return panel([
    panelLabel(title),
    ...bars.map((bar, i) => {
      const lead = i === 0
      return el('div', { display: 'flex', alignItems: 'center', gap: 14, height: 24 }, [
        el(
          'div',
          {
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            width: 110,
            fontSize: 19,
            fontWeight: lead ? 600 : 400,
            color: lead ? color.text : color.muted,
          },
          [dot(lead), bar.name]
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
              boxShadow: lead ? '0 0 18px rgba(255, 181, 71, 0.55)' : 'none',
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
  ])
}

/** "Arakun vs T3 Code vs Orca": the post's headline results as bars, the raccoon on top. */
function benchmark(assets: ArtAssets): Node {
  return onStage(assets, [
    // The light sits on the short amber bars, the numbers the post is about.
    glowSpot(stage.left + 170, 330, 260, 0.13),
    el(
      'div',
      {
        position: 'absolute',
        left: stage.left,
        top: 150,
        width: stage.width,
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
  ])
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
      padding: '12px 18px',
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
  return onStage(assets, [
    glowSpot(stage.left + stage.width / 2, 290, 300),
    panel(
      [
        el('div', { display: 'flex', alignItems: 'center', gap: 10 }, [
          dot(true),
          panelLabel('First launch', true),
        ]),
        el(
          'div',
          { fontSize: 24, fontWeight: 600, color: color.text, marginBottom: 2 },
          'Send crash reports and usage counts?'
        ),
        consentRow('Crash reports', 'off until you say yes'),
        consentRow('Usage counts', 'off until you say yes'),
      ],
      {
        accent: true,
        position: 'absolute',
        left: stage.left,
        top: 150,
        width: stage.width,
        gap: 12,
        padding: '20px 22px',
      }
    ),
    // The one-line way out, under the dialog.
    el(
      'div',
      {
        position: 'absolute',
        left: stage.left,
        top: 470,
        width: stage.width,
        boxSizing: 'border-box',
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
        el('div', { display: 'flex', alignItems: 'center', gap: 10, color: color.amber }, [
          dot(true),
          '0 events',
        ]),
      ]
    ),
  ])
}

/** "PostHog Community Demo Day": the talk as a paused video, on the slide with the 148 check-ins. */
function demoDay(assets: ArtAssets): Node {
  const top = 168
  const height = 304
  const play = svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84" viewBox="0 0 84 84"><circle cx="42" cy="42" r="41" fill="${color.amber}"/><path d="M34 27l24 15-24 15z" fill="${color.ground}"/></svg>`
  )
  return onStage(
    assets,
    [
      glowSpot(stage.left + stage.width / 2, top + height / 2, 320, 0.18),
      // The recording chip, above the player on the left.
      el(
        'div',
        {
          ...mono,
          position: 'absolute',
          left: stage.left,
          top: top - 52,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 14px',
          fontSize: 15,
          color: color.amber,
          background: color.amberWash,
          border: `1px solid ${color.amberEdge}`,
          borderRadius: 999,
        },
        [dot(true, 9), 'Recording · Demo Day']
      ),
      // The player: the slide, the play button and the progress bar.
      el(
        'div',
        {
          position: 'absolute',
          left: stage.left,
          top,
          width: stage.width,
          height,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          boxSizing: 'border-box',
          padding: '0 36px',
          background: color.ground,
          border: `2px solid ${color.amber}`,
          borderRadius: 14,
          boxShadow: amberGlow,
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
              textShadow: '0 0 36px rgba(255, 181, 71, 0.35)',
            },
            '148×'
          ),
          el(
            'div',
            { fontSize: 34, fontWeight: 600, color: color.text, marginTop: 12 },
            '“How’s it going?”'
          ),
          img(play, {
            position: 'absolute',
            right: 36,
            top: (height - 84) / 2 - 6,
            width: 84,
            height: 84,
            boxShadow: '0 0 32px rgba(255, 181, 71, 0.45)',
            borderRadius: 42,
          }),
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
                  alignItems: 'center',
                  flexGrow: 1,
                  height: 4,
                  borderRadius: 2,
                  background: color.lineStrong,
                },
                [
                  el('div', { width: '22%', height: 4, borderRadius: 2, background: color.amber }),
                  // The playhead.
                  el('div', {
                    width: 12,
                    height: 12,
                    marginLeft: -6,
                    borderRadius: 6,
                    background: color.amber,
                    boxShadow: '0 0 12px rgba(255, 181, 71, 0.7)',
                  }),
                ]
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
    ],
    { peekTop: top + 6 }
  )
}

export const arts: Record<string, (assets: ArtAssets) => Node> = {
  architecture,
  benchmark,
  'demo-day': demoDay,
  telemetry,
}
export const artNames = Object.keys(arts)

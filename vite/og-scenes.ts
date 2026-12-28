/**
 * The art on the stage of a page's card, one drawing per kind of scene in
 * src/og-cards.ts. Every scene lights one thing with the amber glow and dot: the
 * newest post, the first topic, the install line.
 */

import type { Scene, SceneRow } from '../src/og-cards.ts'
import type { ArtAssets, Node } from './og-kit.ts'
import {
  color,
  commandLine,
  dot,
  el,
  glowSpot,
  img,
  mono,
  onStage,
  panel,
  panelLabel,
  stage,
} from './og-kit.ts'

const top = 150

/** The images a scene draws, by site path, so the renderer can load them first. */
export function sceneImages(scene: Scene | undefined): string[] {
  switch (scene?.kind) {
    case 'capture':
      return [scene.image]
    case 'list':
      return scene.peek ? [scene.peek] : []
    case 'team':
      return scene.people.map((person) => person.avatar)
    default:
      return []
  }
}

function image(assets: ArtAssets, path: string) {
  const src = assets.images[path]
  if (!src) {
    throw new Error(`og card: image ${path} was not loaded`)
  }
  return src
}

/** One row of a list panel: a dot, the text and a mono note, the lit row raised and in amber. */
function row({ text, note, on = false }: SceneRow, size = 20) {
  return el(
    'div',
    {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '10px 14px',
      borderRadius: 8,
      background: on ? color.amberWash : 'transparent',
      border: `1px solid ${on ? color.amberEdge : 'transparent'}`,
    },
    [
      dot(on),
      el(
        'div',
        {
          flexGrow: 1,
          flexShrink: 1,
          fontSize: size,
          fontWeight: on ? 600 : 400,
          color: on ? color.text : color.muted,
          lineClamp: 1,
        },
        text
      ),
      ...(note
        ? [
            el(
              'div',
              {
                flexShrink: 0,
                fontFamily: 'Geist Mono',
                fontSize: 15,
                color: on ? color.amber : color.faint,
              },
              note
            ),
          ]
        : []),
    ]
  )
}

function listPanel(label: string, rows: SceneRow[], size?: number) {
  // The rows sit 8 px wider than the label, so a lit row's wash reaches past its text.
  return panel(
    [
      el('div', { display: 'flex', marginLeft: 8 }, panelLabel(label, true)),
      el(
        'div',
        { display: 'flex', flexDirection: 'column', gap: 4 },
        rows.map((r) => row(r, size))
      ),
    ],
    {
      accent: true,
      position: 'absolute',
      left: stage.left,
      top,
      width: stage.width,
      padding: '20px 14px 14px',
      gap: 12,
    }
  )
}

/** A round photo with a ring, amber when it is the face the card is about. */
function avatar(src: string, size: number, on: boolean, style: Record<string, unknown> = {}) {
  return el(
    'div',
    {
      display: 'flex',
      width: size,
      height: size,
      boxSizing: 'border-box',
      padding: 4,
      borderRadius: size / 2,
      background: color.ground,
      border: `2px solid ${on ? color.amber : color.lineStrong}`,
      boxShadow: on ? '0 0 36px rgba(255, 181, 71, 0.35)' : 'none',
      ...style,
    },
    img(src, {
      width: size - 12,
      height: size - 12,
      borderRadius: (size - 12) / 2,
      objectFit: 'cover',
    })
  )
}

function list(scene: Extract<Scene, { kind: 'list' }>, assets: ArtAssets): Node {
  const peek = scene.peek
    ? avatar(image(assets, scene.peek), 120, true, {
        position: 'absolute',
        left: stage.left + stage.width - 150,
        top: top - 92,
      })
    : undefined
  return onStage(
    assets,
    [glowSpot(stage.left + 120, top + 80, 260), listPanel(scene.label, scene.rows)],
    {
      peekTop: top,
      peek,
    }
  )
}

/** The features card: the app itself, in a window that runs off the card's right edge. */
function capture(scene: Extract<Scene, { kind: 'capture' }>, assets: ArtAssets): Node {
  // The capture is 719 × 449.
  const width = 719
  const height = 449
  return onStage(
    assets,
    [
      glowSpot(stage.left + 260, top + 200, 340, 0.2),
      el(
        'div',
        {
          position: 'absolute',
          left: stage.left,
          top,
          width: width + 4,
          display: 'flex',
          flexDirection: 'column',
          border: `2px solid ${color.amber}`,
          borderRadius: 14,
          overflow: 'hidden',
          background: color.ground,
          boxShadow: '0 0 64px rgba(255, 181, 71, 0.22)',
        },
        [
          // The title bar, with the window's three dots.
          el(
            'div',
            {
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              height: 34,
              padding: '0 14px',
              borderBottom: `1px solid ${color.lineStrong}`,
            },
            [
              dot(true, 10),
              dot(false, 10),
              dot(false, 10),
              el('div', { ...mono, marginLeft: 14, fontSize: 13, color: color.faint }, scene.label),
            ]
          ),
          img(image(assets, scene.image), {
            width,
            height,
            objectFit: 'cover',
            objectPosition: 'left top',
          }),
        ]
      ),
    ],
    { peekTop: top }
  )
}

function download(scene: Extract<Scene, { kind: 'download' }>, assets: ArtAssets): Node {
  return onStage(assets, [
    glowSpot(stage.left + stage.width / 2, top + 40, 260),
    panel([panelLabel('One line', true), commandLine(scene.command, 16)], {
      accent: true,
      position: 'absolute',
      left: stage.left,
      top,
      width: stage.width,
    }),
    panel(
      [
        panelLabel('Or the build for your platform'),
        el(
          'div',
          { display: 'flex', flexDirection: 'column', gap: 10 },
          scene.platforms.map((p) =>
            el('div', { display: 'flex', alignItems: 'center', gap: 14 }, [
              dot(false),
              el('div', { width: 130, fontSize: 19, color: color.text }, p.text),
              el(
                'div',
                { fontFamily: 'Geist Mono', fontSize: 15, color: color.faint },
                p.note ?? ''
              ),
            ])
          )
        ),
      ],
      { position: 'absolute', left: stage.left, top: top + 128, width: stage.width }
    ),
  ])
}

/** The about card: the people who build it, side by side, each looking over a card of their own. */
function team(scene: Extract<Scene, { kind: 'team' }>, assets: ArtAssets): Node {
  const gap = 20
  const width = (stage.width - gap) / 2
  return onStage(
    assets,
    [
      glowSpot(stage.left + stage.width / 2, 330, 320, 0.16),
      el(
        'div',
        {
          position: 'absolute',
          left: stage.left,
          top: 236,
          width: stage.width,
          display: 'flex',
          gap,
        },
        scene.people.map((person) =>
          panel(
            [
              avatar(image(assets, person.avatar), 140, true, { marginTop: -76 }),
              el(
                'div',
                { fontSize: 26, fontWeight: 600, color: color.text, marginTop: 6 },
                person.name
              ),
              el('div', { display: 'flex', alignItems: 'center', gap: 10 }, [
                dot(true),
                el('div', { ...mono, fontSize: 14, color: color.amber }, person.role),
              ]),
            ],
            { accent: true, width, alignItems: 'center', padding: '0 18px 30px', gap: 12 }
          )
        )
      ),
    ],
    { peek: null }
  )
}

export function drawScene(scene: Scene, assets: ArtAssets): Node {
  switch (scene.kind) {
    case 'capture':
      return capture(scene, assets)
    case 'download':
      return download(scene, assets)
    case 'list':
      return list(scene, assets)
    case 'team':
      return team(scene, assets)
    default:
      throw new Error(`og card: unknown scene ${JSON.stringify(scene)}`)
  }
}

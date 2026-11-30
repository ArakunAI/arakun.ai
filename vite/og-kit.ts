/**
 * The pieces every link preview card is built from: the node helper satori walks,
 * the Brandbook colors, and the stage on the right of a card where its art sits.
 * The post covers (vite/og-art.ts) and the page scenes (vite/og-scenes.ts) both
 * use them, so every card reads as one set.
 */

export const W = 1200
export const H = 630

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
  amberWash: 'rgba(255, 181, 71, 0.08)',
  amberEdge: 'rgba(255, 181, 71, 0.35)',
}

/** The glow under the one amber thing on a card. */
export const amberGlow = '0 0 48px rgba(255, 181, 71, 0.18)'

export const mono = {
  fontFamily: 'Geist Mono',
  letterSpacing: 1.8,
  textTransform: 'uppercase',
}

export interface ArtAssets {
  /** Images a scene names by site path (`/img/app-dark.webp`), as data URLs. */
  images: Record<string, string>
  /** The bare raccoon as a data URL. Its viewBox is 184 × 144. */
  raccoon: string
}

/** An SVG as a data URL, for shapes satori can't draw with boxes. */
export const svgUrl = (svg: string) =>
  `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`

export const img = (src: string, style: Record<string, unknown>) =>
  el('img', style, undefined, { src, width: style.width, height: style.height })

/** Where the art sits: the right part of the card, beside the title. */
export const stage = { left: 640, width: 500 }

/**
 * The ground of the stage: dots every 28 px that fade out toward the edges, and a
 * faint amber light behind the art. An SVG, since satori does not repeat CSS backgrounds.
 */
function stageGround() {
  const w = 640
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${H}"><defs><pattern id="d" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="14" cy="14" r="1.5" fill="${color.lineStrong}"/></pattern><radialGradient id="f" cx="0.5" cy="0.5" r="0.62"><stop offset="0.35" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><radialGradient id="g" cx="0.5" cy="0.55" r="0.5"><stop offset="0" stop-color="${color.amber}" stop-opacity="0.09"/><stop offset="1" stop-color="${color.amber}" stop-opacity="0"/></radialGradient><mask id="m"><rect width="100%" height="100%" fill="url(#f)"/></mask></defs><rect width="100%" height="100%" fill="url(#g)"/><rect width="100%" height="100%" fill="url(#d)" mask="url(#m)"/></svg>`
  return svgUrl(svg)
}

const ground = stageGround()

/**
 * The stage with its art. `peek` is what looks over the top edge of the art, the
 * raccoon unless a scene shows a face of its own; `peekTop` is where that edge is.
 */
export function onStage(
  assets: ArtAssets,
  art: Node[],
  { peekTop = 150, peek }: { peekTop?: number; peek?: Node | null } = {}
): Node {
  const raccoon = img(assets.raccoon, {
    position: 'absolute',
    left: stage.left + stage.width - 190,
    top: peekTop - 112,
    width: 166,
    height: 130,
  })
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex' },
    [
      img(ground, { position: 'absolute', left: 560, top: 0, width: 640, height: H }),
      ...(peek === null ? [] : [peek ?? raccoon]),
      ...art,
    ]
  )
}

/**
 * A pool of amber light centred on (x, y), to sit behind the accent panel so the
 * glow spreads into the dots around it, not only along its edge.
 */
export function glowSpot(x: number, y: number, radius = 260, strength = 0.16) {
  const size = radius * 2
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><defs><radialGradient id="g"><stop offset="0" stop-color="${color.amber}" stop-opacity="${strength}"/><stop offset="0.45" stop-color="${color.amber}" stop-opacity="${strength / 3}"/><stop offset="1" stop-color="${color.amber}" stop-opacity="0"/></radialGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`
  return img(svgUrl(svg), {
    position: 'absolute',
    left: x - radius,
    top: y - radius,
    width: size,
    height: size,
  })
}

/** A box on the stage. `accent` gives it the amber edge and glow: one per card. */
export function panel(
  children: unknown,
  { accent = false, ...style }: { accent?: boolean } & Record<string, unknown> = {}
) {
  return el(
    'div',
    {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      padding: '18px 22px',
      // Satori sizes boxes content-box; without this a 500 px panel draws 548 px wide.
      boxSizing: 'border-box',
      background: color.ground,
      border: `${accent ? 2 : 1}px solid ${accent ? color.amber : color.lineStrong}`,
      borderRadius: 14,
      boxShadow: accent ? amberGlow : 'none',
      ...style,
    },
    children
  )
}

/** The small mono heading at the top of a panel. */
export const panelLabel = (text: string, accent = false) =>
  el('div', { ...mono, fontSize: 15, color: accent ? color.amber : color.faint }, text)

export function chip(text: string, accent: boolean) {
  return el(
    'div',
    {
      display: 'flex',
      padding: '6px 12px',
      fontFamily: 'Geist Mono',
      fontSize: 17,
      color: accent ? color.amber : color.text,
      background: accent ? color.amberWash : color.raised,
      border: `1px solid ${accent ? color.amberEdge : color.lineStrong}`,
      borderRadius: 6,
    },
    text
  )
}

/** A dot, amber when it marks the thing the card is about. */
export const dot = (on: boolean, size = 8) =>
  el('div', {
    width: size,
    height: size,
    flexShrink: 0,
    borderRadius: size / 2,
    background: on ? color.amber : color.lineStrong,
    boxShadow: on ? '0 0 12px rgba(255, 181, 71, 0.6)' : 'none',
  })

const urlPart = /(?<url>https?:\/\/\S+)/u
const isUrl = /^https?:/u

/** `$ command`, with the URL in amber, the way the site's install line shows it. */
export function commandLine(command: string, size = 19) {
  const parts = command.split(urlPart)
  return el('div', { display: 'flex', gap: 12, fontFamily: 'Geist Mono', fontSize: size }, [
    el('span', { color: color.faint }, '$'),
    el(
      'div',
      { display: 'flex', color: color.text, whiteSpace: 'pre' },
      parts.map((part) => el('span', { color: isUrl.test(part) ? color.amber : color.text }, part))
    ),
  ])
}

import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { compile } from '@inlang/paraglide-js'
import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'
import type { Plugin } from 'vite'
import { runnerImport } from 'vite'
import type * as Cards from '../src/og-cards.ts'
import { blogContent } from './blog.ts'
import { docsContent } from './docs.ts'
import { drawCover } from './og-art.ts'
import type { ArtAssets, Node } from './og-kit.ts'
import { color, commandLine, el, glowSpot, H, img, W } from './og-kit.ts'
import { drawScene, sceneImages } from './og-scenes.ts'

type OgCard = Cards.OgCard

const PARAGLIDE_IMPORT = /^#\/paraglide\//u

/**
 * Renders a link preview card for every page in src/og-cards.ts: emitted into
 * the client build at /og/<page>.png, served on request in dev. The layout is
 * the Brandbook's social card (Doop canvas pr25gtHBtk, "OG card · dark"):
 * black ground, a mono label, the title and one line on the left, and on the
 * right the page's art: a post's cover (src/covers.ts, drawn by vite/og-art.ts), a page's scene
 * (vite/og-scenes.ts), or else the bare raccoon cropped at the right edge.
 */

const require = createRequire(import.meta.url)
const fontFile = (pkg: string, file: string) =>
  readFile(join(dirname(require.resolve(`${pkg}/package.json`)), 'files', file))

interface Assets extends ArtAssets {
  fonts: Parameters<typeof satori>[1]['fonts']
}

async function loadAssets(root: string): Promise<Assets> {
  // Satori reads static TTF/WOFF faces, not the variable WOFF2 the site uses.
  const [regular, semibold, mono, raccoon] = await Promise.all([
    fontFile('@fontsource/geist', 'geist-latin-400-normal.woff'),
    fontFile('@fontsource/geist', 'geist-latin-600-normal.woff'),
    fontFile('@fontsource/geist-mono', 'geist-mono-latin-400-normal.woff'),
    readFile(join(root, 'assets/brand/raccoon-paper.svg')),
  ])
  return {
    fonts: [
      { name: 'Geist', data: regular, weight: 400, style: 'normal' },
      { name: 'Geist', data: semibold, weight: 600, style: 'normal' },
      { name: 'Geist Mono', data: mono, weight: 400, style: 'normal' },
    ],
    raccoon: `data:image/svg+xml;base64,${raccoon.toString('base64')}`,
    images: {},
  }
}

// resvg can't decode WebP, so a capture for a card is a PNG in assets/og/.
const mime: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
}

/** Loads the images a card's scene names, once each: `/…` from public/, anything else from the repo. */
async function loadImages(root: string, assets: Assets, paths: string[]) {
  await Promise.all(
    paths
      .filter((path) => !assets.images[path])
      .map(async (path) => {
        const type = mime[path.split('.').at(-1) ?? '']
        if (!type) {
          throw new Error(`og card: ${path} is not a png or jpeg image`)
        }
        const data = await readFile(
          path.startsWith('/') ? join(root, 'public', path) : join(root, path)
        )
        assets.images[path] = `data:${type};base64,${data.toString('base64')}`
      })
  )
}

/** A short title beside the big raccoon gets the full 96 px; longer ones, and any beside art, step down to fit in two lines. */
function titleSize(title: string, beside: boolean) {
  if (title.length <= 12 && !beside) {
    return 96
  }
  if (title.length <= 16) {
    return 76
  }
  return title.length <= 36 ? 60 : 52
}

// A sentence ends at . ! or ? before a space, so "claude.ai" stays whole.
const sentenceEnd = /(?<=[.!?])\s+/u

/**
 * The line under the title, at most about three lines on the card. A longer one ends
 * at its last whole sentence that fits, so it never stops mid-word with an ellipsis.
 */
export function cardLine(line: string, max = 120) {
  if (line.length <= max) {
    return line
  }
  const sentences = line.split(sentenceEnd)
  let fit = ''
  for (const sentence of sentences) {
    const next = fit ? `${fit} ${sentence}` : sentence
    if (next.length > max) {
      break
    }
    fit = next
  }
  if (fit) {
    return fit
  }
  // One long sentence: end it at a colon if that leaves enough to say something.
  const colon = line.lastIndexOf(':', max)
  if (colon > max / 2) {
    return `${line.slice(0, colon)}.`
  }
  // Else the clamp's ellipsis.
  return line
}

/** The raccoon mark and the crumbs: the site faint, the page's own crumbs brighter. */
function label(parts: string[], assets: Assets): Node {
  const sep = el('span', { color: color.lineStrong }, '/')
  return el(
    'div',
    {
      position: 'absolute',
      left: 72,
      top: 58,
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      fontFamily: 'Geist Mono',
      fontSize: 20,
      letterSpacing: 1.6,
      textTransform: 'uppercase',
    },
    [
      img(assets.raccoon, { width: 41, height: 32, marginRight: 4 }),
      ...parts.flatMap((part, i) => [
        ...(i > 0 ? [sep] : []),
        el('span', { color: i === 0 ? color.faint : color.muted }, part),
      ]),
    ]
  )
}

/** The bare raccoon, cropped at the right edge: the home card and pages with no art of their own. */
function bigRaccoon(assets: Assets) {
  // The mark's viewBox is 184 × 144.
  return el(
    'div',
    { position: 'absolute', left: 0, top: 0, width: W, height: H, display: 'flex' },
    [
      glowSpot(1000, 400, 360, 0.1),
      img(assets.raccoon, { position: 'absolute', right: -110, top: 104, width: 670, height: 524 }),
    ]
  )
}

function layout(card: OgCard, assets: Assets): Node {
  const { art } = card
  const size = titleSize(card.title, Boolean(art || card.scene))
  let stageArt: Node
  if (art) {
    stageArt = drawCover(art, assets)
  } else if (card.scene) {
    stageArt = drawScene(card.scene, assets)
  } else {
    stageArt = bigRaccoon(assets)
  }
  const wide = !(art || card.scene)
  return el(
    'div',
    {
      width: W,
      height: H,
      display: 'flex',
      position: 'relative',
      background: color.ground,
      fontFamily: 'Geist',
    },
    [
      stageArt,
      label(card.label, assets),
      el(
        'div',
        {
          position: 'absolute',
          left: 72,
          bottom: 72,
          width: wide ? 548 : 520,
          display: 'flex',
          flexDirection: 'column',
          gap: 23,
        },
        [
          el(
            'div',
            {
              fontSize: size,
              fontWeight: 600,
              letterSpacing: -0.04 * size,
              lineHeight: size > 80 ? 0.95 : 1.02,
              color: color.text,
            },
            card.title
          ),
          el(
            'div',
            {
              fontSize: 28,
              lineHeight: 1.3,
              letterSpacing: -0.28,
              color: color.muted,
              lineClamp: 3,
            },
            cardLine(card.line)
          ),
          ...(card.install
            ? [
                el(
                  'div',
                  {
                    display: 'flex',
                    alignSelf: 'flex-start',
                    marginTop: 10,
                    padding: '16px 22px',
                    background: color.raised,
                    border: `1px solid ${color.lineStrong}`,
                    borderRadius: 10,
                  },
                  commandLine(card.install, 20)
                ),
              ]
            : []),
        ]
      ),
    ]
  )
}

async function toSvg(card: OgCard, assets: Assets, root: string) {
  await loadImages(root, assets, sceneImages(card.scene))
  // satori's types want a ReactNode; a plain { type, props } tree is what it walks.
  return await satori(layout(card, assets) as never, {
    width: W,
    height: H,
    fonts: assets.fonts,
  })
}

const toPng = (svg: string) =>
  new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { loadSystemFonts: false } })
    .render()
    .asPng()

export function ogCards(): Plugin {
  let root = process.cwd()
  let assets: Promise<Assets> | undefined
  // Loaded once, on first use.
  const getAssets = () => {
    assets ??= loadAssets(root)
    return assets
  }
  // Loaded through Vite so the #/ imports resolve; fresh on every call so dev shows edits.
  // A build leaves drafts out of the cards, as it leaves them out of the site.
  let command: 'build' | 'serve' = 'serve'
  const loadCards = async () => {
    // The app's Paraglide plugin serves message code as virtual modules this Vite can't
    // see, so the cards read their own plain copy of it.
    const messages = join(root, 'node_modules/.cache/og-paraglide')
    await compile({
      project: join(root, 'project.inlang'),
      outdir: messages,
      strategy: ['baseLocale'],
    })
    const { module } = await runnerImport<typeof Cards>(join(root, 'src/og-cards.ts'), {
      configFile: false,
      root,
      logLevel: 'error',
      resolve: {
        tsconfigPaths: true,
        alias: [{ find: PARAGLIDE_IMPORT, replacement: `${messages}/` }],
      },
      // The cards list blog posts and docs pages, which come through these plugins.
      plugins: [blogContent({ drafts: command === 'serve' }), docsContent()],
    })
    return module.ogCards.map((card) => ({
      card,
      file: module.ogImagePath(card.path, card.language),
    }))
  }

  return {
    name: 'arakun:og-cards',
    configResolved({ root: configRoot, command: configCommand }) {
      root = configRoot
      command = configCommand
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0]
        if (!url?.startsWith('/og/')) {
          return next()
        }
        try {
          const match = (await loadCards()).find((c) => c.file === url)
          if (!match) {
            return next()
          }
          const svg = await toSvg(match.card, await getAssets(), root)
          const png = toPng(svg)
          res.setHeader('Content-Type', 'image/png')
          res.setHeader('Cache-Control', 'no-store')
          res.end(png)
        } catch (error) {
          next(error)
        }
      })
    },
    async generateBundle() {
      if (this.environment.name !== 'client') {
        return
      }
      const loaded = await getAssets()
      const cards = await loadCards()
      const svgs = await Promise.all(cards.map(({ card }) => toSvg(card, loaded, root)))
      for (const [i, { file }] of cards.entries()) {
        this.emitFile({ type: 'asset', fileName: file.slice(1), source: toPng(svgs[i] as string) })
      }
    },
  }
}

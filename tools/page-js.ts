// How much JavaScript a page makes the browser load, gzipped: every script, module
// preload and island in its HTML, and each file those import. A file loaded by a dynamic
// import() is not counted: that happens on a click or when a part scrolls into view.
//
//   node tools/page-js.ts http://localhost:4173 / /features /blog
import { gzipSync } from 'node:zlib'

const SCRIPT = /<script\b[^>]*\bsrc="(?<src>[^"]+)"/gu
const PRELOAD = /<link\b[^>]*\brel="modulepreload"[^>]*>/gu
const HREF = /\bhref="(?<href>[^"]+)"/u
// An island names its component and the code that renders it.
const ISLAND = /\b(?:component-url|renderer-url|before-hydration-url)="(?<url>[^"]+)"/gu
// Static imports in a built module: `from"./x.js"` and `import"./x.js"`.
const IMPORT = /(?:\bfrom|\bimport)\s*["'](?<path>[^"']+\.m?js)["']/gu
const INLINE =
  /<script\b(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>(?<code>[\s\S]*?)<\/script>/gu

const [origin, ...paths] = process.argv.slice(2)
if (!origin || paths.length === 0) {
  console.error('usage: node tools/page-js.ts <origin> <path>...')
  process.exit(1)
}

interface Module {
  imports: string[]
  size: number
}

const modules = new Map<string, Promise<Module>>()

function load(url: string): Promise<Module> {
  let module = modules.get(url)
  if (!module) {
    module = fetch(url).then(async (response) => {
      if (!response.ok) {
        throw new Error(`${url}: ${response.status}`)
      }
      const code = await response.text()
      return {
        size: gzipSync(code).length,
        imports: [...code.matchAll(IMPORT)].map(
          (match) => new URL(match.groups?.path ?? '', url).href
        ),
      }
    })
    modules.set(url, module)
  }
  return module
}

/** Every file the entries load, themselves included. */
async function closure(entries: Iterable<string>): Promise<Map<string, number>> {
  const seen = new Map<string, number>()
  let next = [...entries]
  while (next.length > 0) {
    const fresh = [...new Set(next)].filter((url) => !seen.has(url))
    // biome-ignore lint/performance/noAwaitInLoops: each round needs the imports the last one found.
    const loaded = await Promise.all(fresh.map(load))
    next = []
    for (const [i, url] of fresh.entries()) {
      seen.set(url, loaded[i]?.size ?? 0)
      next.push(...(loaded[i]?.imports ?? []))
    }
  }
  return seen
}

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} kB`

async function measure(path: string): Promise<string> {
  const response = await fetch(new URL(path, origin), { headers: { accept: 'text/html' } })
  const html = await response.text()
  const files = new Set<string>()
  for (const match of html.matchAll(SCRIPT)) {
    files.add(new URL(match.groups?.src ?? '', origin).href)
  }
  for (const match of html.matchAll(PRELOAD)) {
    const href = HREF.exec(match[0])?.groups?.href
    if (href) {
      files.add(new URL(href, origin).href)
    }
  }
  for (const match of html.matchAll(ISLAND)) {
    files.add(new URL(match.groups?.url ?? '', origin).href)
  }
  const loaded = await closure(files)
  const external = [...loaded.values()].reduce((sum, size) => sum + size, 0)
  const inline = [...html.matchAll(INLINE)].reduce(
    (sum, match) => sum + gzipSync(match.groups?.code ?? '').length,
    0
  )
  return `${path}\t${response.status}\t${loaded.size} files\t${kb(external)}\tinline ${kb(inline)}`
}

process.stdout.write(`${(await Promise.all(paths.map(measure))).join('\n')}\n`)

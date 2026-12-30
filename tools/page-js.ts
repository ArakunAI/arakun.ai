// How much JavaScript a page makes the browser load: every script and module preload in
// its HTML, gzipped. Chunks a script imports later are not counted, so the number is the
// least a visitor downloads.
//
//   node tools/page-js.ts http://localhost:4173 / /features /blog
import { gzipSync } from 'node:zlib'

const SCRIPT = /<script\b[^>]*\bsrc="(?<src>[^"]+)"/gu
const PRELOAD = /<link\b[^>]*\brel="modulepreload"[^>]*>/gu
const HREF = /\bhref="(?<href>[^"]+)"/u
const INLINE =
  /<script\b(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>(?<code>[\s\S]*?)<\/script>/gu

const [origin, ...paths] = process.argv.slice(2)
if (!origin || paths.length === 0) {
  console.error('usage: node tools/page-js.ts <origin> <path>...')
  process.exit(1)
}

const sizes = new Map<string, number>()

async function gzipSize(url: string): Promise<number> {
  const known = sizes.get(url)
  if (known !== undefined) {
    return known
  }
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`${url}: ${response.status}`)
  }
  const size = gzipSync(new Uint8Array(await response.arrayBuffer())).length
  sizes.set(url, size)
  return size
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
  const fileSizes = await Promise.all([...files].map(gzipSize))
  const external = fileSizes.reduce((sum, size) => sum + size, 0)
  const inline = [...html.matchAll(INLINE)].reduce(
    (sum, match) => sum + gzipSync(match.groups?.code ?? '').length,
    0
  )
  return `${path}\t${response.status}\t${files.size} files\t${kb(external)}\tinline ${kb(inline)}`
}

process.stdout.write(`${(await Promise.all(paths.map(measure))).join('\n')}\n`)

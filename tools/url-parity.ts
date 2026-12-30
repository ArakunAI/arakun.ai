// Whether two builds of the site answer the same: the status, the content type and where
// a redirect leads, for every page in the first one's sitemap and for the files machines
// read. It asks with HEAD, so `/dl` and `/install` count nothing.
//
//   node tools/url-parity.ts https://arakun.ai http://localhost:4321
const LOC = /<loc>\s*(?<url>[^<]+?)\s*<\/loc>/gu

const FILES = [
  '/robots.txt',
  '/llms.txt',
  '/sitemap.xml',
  '/install',
  '/install.sh',
  '/install.ps1',
  '/install-server',
  '/dl/nope',
  '/features.md',
  '/help/install',
  '/vote',
  '/changelog',
  '/no-such-page',
]

const [was, now] = process.argv.slice(2)
if (!(was && now)) {
  console.error('usage: node tools/url-parity.ts <origin> <other origin>')
  process.exit(1)
}

async function answer(origin: string, path: string) {
  const res = await fetch(`${origin}${path}`, { method: 'HEAD', redirect: 'manual' })
  // A redirect inside the site may name an origin, which differs between the two.
  const to = (res.headers.get('location') ?? '').replace(was, '').replace(now, '')
  return [res.status, res.headers.get('content-type') ?? '', to].join(' ').trim()
}

async function compare() {
  const sitemap = await (await fetch(`${was}/sitemap.xml`)).text()
  const pages = [...sitemap.matchAll(LOC)].map((match) => new URL(match.groups?.url ?? '').pathname)
  const paths = [...new Set([...pages, ...FILES])]

  let different = 0
  for (const path of paths) {
    // biome-ignore lint/performance/noAwaitInLoops: one path at a time, so the live site gets no burst of requests.
    const [before, after] = await Promise.all([answer(was, path), answer(now, path)])
    if (before !== after) {
      different += 1
      console.log(`${path}\n  ${was}: ${before}\n  ${now}: ${after}`)
    }
  }
  console.log(`${paths.length} paths, ${different} that answer differently`)
  return different
}

compare().then((different) => process.exit(different ? 1 : 0))

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countedDownloads, INSTALLERS, installer } from './installer.ts'

// The download lines as tools/install-release.sh and .ps1 in the app repository write them.
const SH = `base=https://github.com/$repo/releases/download/$version
  curl -fSL --progress-bar -o "$tmp/$file" "$base/$file" ||
    die "could not download $base/$file"
main "$@"
`
const PS1 = `    $base = "https://github.com/$repo/releases/download/$version"
        Invoke-WebRequest -UseBasicParsing -Uri "$base/$name.zip" -OutFile $zip
        Invoke-WebRequest -UseBasicParsing -Uri "$base/SHA256SUMS" -OutFile $sums
`

const serving = (script: string) => (async () => new Response(script)) as unknown as typeof fetch

const has = (text: string, part: string) => assert.ok(text.includes(part), `missing: ${part}`)

test('the archive download goes through the site, and nothing else does', () => {
  const sh = countedDownloads(SH, 'https://arakun.dev')
  has(sh, '-o "$tmp/$file" "https://arakun.dev/dl/release/$version/$file" ||')
  // The error message still names GitHub.
  has(sh, 'die "could not download $base/$file"')
  const ps1 = countedDownloads(PS1, 'https://arakun.dev')
  has(ps1, '-Uri "https://arakun.dev/dl/release/$version/$name.zip" -OutFile $zip')
  // The checksums still come from GitHub itself.
  has(ps1, '-Uri "$base/SHA256SUMS"')
})

test('a script without the known line is served as it is', () => {
  const script = 'echo "a script from the future"\n'
  assert.equal(countedDownloads(script, 'https://arakun.dev'), script)
})

test('an origin that is not plainly a host falls back to the site', () => {
  has(countedDownloads(SH, 'https://evil"$(id)'), '"https://arakun.dev/dl/release/')
  has(countedDownloads(SH, 'http://localhost:3000'), '"http://localhost:3000/dl/release/')
})

test('the server script gets both edits: --server and the counted download', async () => {
  const res = await installer(INSTALLERS.server, 'https://arakun.dev', serving(SH))
  const body = await res.text()
  has(body, 'main --server "$@"')
  has(body, '"https://arakun.dev/dl/release/$version/$file"')
})

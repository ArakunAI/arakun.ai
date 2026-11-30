/**
 * `curl -fsSL https://arakun.dev/install | sh`, `curl -fsSL https://arakun.dev/install-server | sh`
 * and `irm https://arakun.dev/install.ps1 | iex`.
 * The scripts come from the app repository's main, so a fix there reaches the
 * one-line install without redeploying the site. Plain text, so a browser shows
 * the script for reading before anyone runs it.
 */

import { site } from './site.ts'

const RELEASES = 'https://github.com/arakunhq/arakun/releases'

/**
 * The line of each script that downloads the release archive from GitHub, and the same
 * line through this site's `/dl/release/<tag>/<file>` (src/routes/dl.release.$version.$file.ts),
 * which counts the download and redirects to the same file. The script still checks it
 * against the release's signed checksums, so the detour adds no trust in this site.
 */
const DOWNLOAD_LINES = [
  {
    from: 'curl -fSL --progress-bar -o "$tmp/$file" "$base/$file"',
    to: (origin: string) =>
      `curl -fSL --progress-bar -o "$tmp/$file" "${origin}/dl/release/$version/$file"`,
  },
  {
    from: 'Invoke-WebRequest -UseBasicParsing -Uri "$base/$name.zip" -OutFile $zip',
    to: (origin: string) =>
      `Invoke-WebRequest -UseBasicParsing -Uri "${origin}/dl/release/$version/$name.zip" -OutFile $zip`,
  },
]

// The origin goes into a shell script, so only one that is plainly a host and a port.
const SAFE_ORIGIN = /^https?:\/\/[a-z0-9.-]+(?::\d{1,5})?$/u

/**
 * Sends the script's archive download through this site. A script whose download line
 * has changed is served as it is: the install works, only uncounted, and a warning in
 * the Worker's logs says the line needs updating here.
 */
export function countedDownloads(script: string, origin: string): string {
  const base = SAFE_ORIGIN.test(origin) ? origin : site.url
  const line = DOWNLOAD_LINES.find(({ from }) => script.includes(from))
  if (!line) {
    console.warn('The install script has no known download line; its downloads go uncounted.')
    return script
  }
  return script.replace(line.from, line.to(base))
}

/** The last line of tools/install-release.sh, which runs it. Its header asks to keep it as is. */
const RUN = /\nmain "\$@"\n?$/u

export const INSTALLERS = {
  sh: {
    file: 'tools/install-release.sh',
    fail: `echo "arakun: the installer is not published yet. See ${RELEASES}" >&2; exit 1\n`,
  },
  /**
   * The same script, run with `--server`: `curl | sh -s -- --server` is hard to remember.
   * A script whose last line has changed is not run with a guess: it fails instead.
   */
  server: {
    file: 'tools/install-release.sh',
    fail: `echo "arakun: the server installer is not published yet. See ${RELEASES}" >&2; exit 1\n`,
    edit: (script: string) =>
      RUN.test(script) ? script.replace(RUN, '\nmain --server "$@"\n') : undefined,
  },
  ps1: {
    file: 'tools/install-release.ps1',
    fail: `throw "arakun: the installer is not published yet. See ${RELEASES}"\n`,
  },
} as const

export interface Installer {
  /** Changes the script before it is served; undefined serves `fail`. */
  edit?: (script: string) => string | undefined
  fail: string
  file: string
}

/**
 * `origin`: this site, as the request reached it, for the counted download link. A local
 * run then counts nothing (src/download-counts.ts skips local hosts).
 */
export async function installer(
  spec: Installer,
  origin: string = site.url,
  fetcher: typeof fetch = fetch
): Promise<Response> {
  let body: string = spec.fail
  try {
    const res = await fetcher(
      `https://raw.githubusercontent.com/arakunhq/arakun/main/${spec.file}`,
      {
        cf: { cacheTtl: 300, cacheEverything: true },
      } as RequestInit
    )
    if (res.ok) {
      const script = await res.text()
      const edited = spec.edit ? spec.edit(script) : script
      body = edited === undefined ? spec.fail : countedDownloads(edited, origin)
    }
  } catch {
    // Same as a failed fetch: a script that stops.
  }
  // A failed fetch must still be a script that stops, never an HTML page piped
  // into sh. It is a 200 because `curl -f` hides the body of an error, and then
  // the reader would see nothing at all.
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'x-content-type-options': 'nosniff',
    },
  })
}

/** HEAD: the GET's status and headers, without the script. */
export async function head(spec: Installer, fetcher: typeof fetch = fetch): Promise<Response> {
  const res = await installer(spec, site.url, fetcher)
  return new Response(null, { status: res.status, headers: res.headers })
}

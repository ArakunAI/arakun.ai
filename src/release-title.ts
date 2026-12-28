/**
 * What each release is about, in a few words, for the ship log on the About page. The
 * changelog itself is in the docs (ArakunAI/docs).
 */

/**
 * The first releases. Their notes on GitHub have no written title. They are also all the
 * releases there are to show if GitHub has never been reachable.
 */
export const firstReleases: Record<string, { publishedAt: string; title: string }> = {
  'v0.16.1': { title: 'Smoother drawing', publishedAt: '2026-11-22T12:30:25Z' },
  'v0.16.0': {
    title: 'A session tree in the sidebar and branch lanes',
    publishedAt: '2026-11-22T06:06:22Z',
  },
  'v0.15.0': {
    title: 'PostHog experiments, SSH commands and a faster app',
    publishedAt: '2026-11-22T04:41:22Z',
  },
  'v0.14.1': { title: 'Safer pull request reviews', publishedAt: '2026-11-22T01:46:59Z' },
  'v0.14.0': { title: 'Scenes in the Isometric tab', publishedAt: '2026-11-21T20:18:42Z' },
  'v0.13.0': { title: 'A Doop tab and a new model picker', publishedAt: '2026-11-21T18:35:37Z' },
  'v0.12.1': { title: 'Privacy and phone pairing fixes', publishedAt: '2026-11-21T17:40:57Z' },
  'v0.12.0': {
    title: 'Connect arakun-pilot, AI commit messages and more contrast',
    publishedAt: '2026-11-20T23:48:48Z',
  },
  'v0.11.1': { title: 'Server skills in the / menu', publishedAt: '2026-11-20T19:10:27Z' },
  'v0.11.0': { title: 'Sandboxed agents and server files', publishedAt: '2026-11-20T18:16:22Z' },
  'v0.10.0': { title: 'Cursor, PostHog and project icons', publishedAt: '2026-11-20T16:45:34Z' },
  'v0.9.0': {
    title: 'Server models, clearer words and GitHub links',
    publishedAt: '2026-11-20T11:28:31Z',
  },
  'v0.8.0': {
    title: 'A customize panel and conflicts for agents',
    publishedAt: '2026-11-20T07:33:56Z',
  },
  'v0.7.0': {
    title: 'Devin, pull requests from the app and review comments',
    publishedAt: '2026-11-19T22:45:56Z',
  },
  'v0.6.0': {
    title: 'Servers in projects, one composer menu and nightly builds',
    publishedAt: '2026-11-19T01:44:12Z',
  },
  'v0.5.0': { title: 'Reopen closed tabs and Linux on ARM', publishedAt: '2026-11-18T05:32:04Z' },
  'v0.4.1': { title: 'arakun-server for Linux', publishedAt: '2026-11-17T23:58:53Z' },
  'v0.4.0': {
    title: 'Interrupt the agent and clone from a link',
    publishedAt: '2026-11-17T22:55:44Z',
  },
  'v0.3.1': { title: 'arakun-pilot in the GitHub tab', publishedAt: '2026-11-17T20:13:39Z' },
  'v0.3.0': {
    title: 'Updates by themselves, browser tabs and a Marketplace',
    publishedAt: '2026-11-17T19:04:10Z',
  },
  'v0.2.1': {
    title: 'Remote servers, a GitHub tab and Codex',
    publishedAt: '2026-11-17T03:37:05Z',
  },
  'v0.1.0': { title: 'The first release', publishedAt: '2026-11-14T19:15:17Z' },
}

const COMMENT = /<!--[\s\S]*?(?:-->|$)/gu
const HEADING = /^##\s+(?<title>.+?)\s*#*$/u
/** GitHub's own heading above its generated list: no title was written. */
const GENERATED = /^what['’]s changed$/iu
const MARKUP = /[*_`]/gu
const END_PERIOD = /\.$/u

/** The `##` title at the top of a release's notes, which the app's version bump writes. */
export function titleFrom(body: string): string | null {
  const [first = ''] = body.replace(COMMENT, '').trimStart().split('\n')
  const title = HEADING.exec(first.trim())?.groups?.title
  if (!title || GENERATED.test(title)) {
    return null
  }
  return title.replace(MARKUP, '').slice(0, 80).replace(END_PERIOD, '')
}

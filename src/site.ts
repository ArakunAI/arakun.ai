/** Facts and links the whole site shares. Checked against github.com/ArakunHQ/arakun. */
const org = 'https://github.com/ArakunHQ'
const repo = `${org}/arakun`
const version = '0.37.0'
const release = `${repo}/releases/download/v${version}`

/** Supported coding agents and their Mintlify doc slugs under docs.arakun.dev. */
export const agents = [
  { name: 'Claude Code', slug: 'claude-code' },
  { name: 'Codex', slug: 'codex' },
  { name: 'Devin', slug: 'devin' },
  { name: 'Cursor', slug: 'cursor' },
  { name: 'Droid', slug: 'droid' },
  { name: 'OpenCode', slug: 'opencode' },
  { name: 'Antigravity', slug: 'antigravity' },
  { name: 'Workers AI', slug: 'workers-ai' },
] as const

export const agentList =
  'Claude Code, Codex, Devin, Cursor, Droid, OpenCode, Antigravity and Workers AI'

export const site = {
  name: 'Arakun',
  line: 'One native window for your coding agents.',
  /** The home page's description in search results, and the app's in its structured data. */
  description: `Arakun is a native app where ${agentList} work side by side, each on its own git worktree.`,
  /** Absolute origin, for links that leave the site: og:image, canonical URLs. */
  url: 'https://arakun.dev',
  /** The day the home page last changed in substance, for the sitemap. */
  updated: '2026-11-30',
  /**
   * The fallback release, for when GitHub cannot be reached. Pages show the newest
   * release from GitHub instead (useLatest in src/components/ui.tsx).
   */
  version,
  released: 'December 3, 2026',
  license: 'AGPL-3.0',
  installUrl: 'https://arakun.dev/install',
  /** The docs, on Mintlify (docs/ in this repo). /docs/<page> here redirects to them. */
  /** The docs, rendered here from docs/ (src/docs-data.ts). Agents read `${docsUrl}/<slug>.md`. */
  docsUrl: 'https://arakun.dev/docs',
  /** arakun-server alone, for Linux machines with no display (src/routes/install-server.ts). */
  installServerUrl: 'https://arakun.dev/install-server',
  githubUrl: repo,
  githubOrgUrl: org,
  issuesUrl: `${repo}/issues`,
  licenseUrl: `${repo}/blob/main/LICENSE`,
  releasesUrl: `${repo}/releases`,
  sourceUrl: `${repo}#build-from-source`,
  contributingUrl: `${repo}/blob/main/CONTRIBUTING.md`,
  /** Where SECURITY.md sends a security problem: a private advisory, never a public issue. */
  securityUrl: `${repo}/security/advisories/new`,
  privacyEmail: 'privacy@arakun.dev',
  salesEmail: 'sales@arakun.dev',
  supportEmail: 'support@arakun.dev',
  /** Each founder's own address, for the team on the about page and the contact form. */
  teamEmails: { 'karlo-aldrete': 'karlo@arakun.dev', 'rik-visser': 'rik@arakun.dev' },
  /**
   * Who runs the site, for the privacy page and the footer of every email we send. Arakun
   * is our trade name. The PostHog email templates repeat this name and address: change
   * them with it.
   */
  operator: {
    name: 'Arakun',
    address: '131 Continental Dr, Suite 305, Newark, DE 19713, USA',
  },
  downloads: {
    Linux: `${release}/arakun-v${version}-linux-x86_64.tar.gz`,
    'Linux arm64': `${release}/arakun-v${version}-linux-arm64.tar.gz`,
    Windows: `${release}/arakun-v${version}-windows-x86_64.zip`,
    macOS: `${release}/arakun-v${version}-macos-arm64.dmg`,
  },
}

export type Platform = keyof typeof site.downloads

/**
 * The header of each inner page. The page shows it in its PageHeader and its
 * link preview card (src/og-cards.ts) uses the same title and lead. `tab` is the
 * <title>: what search results and the browser tab show, so it names the page's topic.
 * `description` is for search results when the lead is too short for one (at least 70
 * characters). `updated` is the day the page last changed in substance, for the sitemap:
 * change it with the page.
 */
export const pages = {
  features: {
    path: '/features',
    updated: '2026-11-30',
    label: 'Features',
    tab: 'Features: many coding agents in one window · Arakun',
    title: 'Everything Arakun does',
    lead: 'Grouped like the docs, and each part links to the page that explains it in full.',
  },
  download: {
    path: '/download',
    updated: '2026-11-30',
    label: 'Download',
    tab: 'Download Arakun for Linux, Windows and macOS',
    // Not "Install Arakun": that is the title of the install page in the docs.
    title: 'Download Arakun',
    lead: `One line in a terminal, or download the build for your platform. Free and open source under ${site.license}.`,
  },
  changelog: {
    path: '/changelog',
    updated: '2026-11-30',
    label: 'Changelog',
    tab: 'Arakun changelog: every release, newest first',
    title: 'What changed',
    lead: 'Every release, newest first.',
    description:
      'Every Arakun release, newest first: new features, fixes and changes to the native app for Claude Code, Codex, Devin, Cursor and other coding agents.',
  },
  blog: {
    path: '/blog',
    updated: '2026-11-30',
    label: 'Blog',
    tab: 'Blog: benchmarks and engineering notes · Arakun',
    title: 'Engineering notes',
    lead: 'Measured numbers, architecture notes and decisions behind Arakun.',
    description:
      'Measured benchmarks, Rust and GPUI architecture notes, and product decisions from the team building Arakun.',
  },
  privacy: {
    path: '/privacy',
    updated: '2026-12-02',
    label: 'Privacy',
    tab: 'Privacy: what arakun.dev and the app collect · Arakun',
    title: 'Privacy',
    lead: 'What arakun.dev and the Arakun app collect, why, and how to say no.',
    description:
      'What arakun.dev and the Arakun app collect, why they collect it, who processes it and how to turn it off.',
  },
  about: {
    path: '/about',
    updated: '2026-11-30',
    label: 'About',
    tab: 'About Arakun: who builds it and why',
    title: 'Two people, many agents',
    lead: 'Karlo and Rik build Arakun, one native window for your coding agents. Here is why we started, who we are and how often we ship.',
  },
  pro: {
    path: '/pro',
    updated: '2026-11-30',
    label: 'Pro',
    tab: 'Arakun Pro: cloud machines, teams and more · Waitlist',
    title: 'Arakun Pro is coming',
    lead: 'Cloud machines, teams and Linear delegation, on top of the free app. Waitlist members get early access for free.',
    description:
      'Arakun Pro adds cloud machines for your coding agents, end to end encrypted teams, Linear delegation and higher limits. Join the waitlist.',
  },
  contact: {
    path: '/contact',
    updated: '2026-12-01',
    label: 'Contact',
    tab: 'Contact Arakun: help, bugs, ideas, sales and privacy',
    title: 'Talk to us',
    lead: 'Pick what it is about and answer a few short questions. Your message goes straight to whoever can help.',
    description:
      'Get help with Arakun, report a bug, suggest a feature, talk to sales, ask about privacy or write to one of the founders.',
  },
}

export const installCommands = {
  sh: `curl -fsSL ${site.installUrl} | sh`,
  powershell: `irm ${site.installUrl}.ps1 | iex`,
  server: `curl -fsSL ${site.installServerUrl} | sh`,
}

/** Why Arakun, in four points: the Markdown copies of the home and features pages (src/markdown.ts). */
export const pillars = [
  {
    title: 'Many agents, one place',
    body: `${agentList} side by side. Each task gets its own worktree, so agents don't step on each other.`,
  },
  {
    title: 'Agents can use the app',
    body: 'The arakun command lets an agent open pages, read terminals, run the project check and leave review drafts.',
  },
  {
    title: 'Know what they are doing',
    body: 'A Dynamic Island, an Inbox and a phone remote tell you when a session finishes, fails or needs an answer.',
  },
  {
    title: 'Native and fast',
    body: 'A GPU-rendered Rust app, not a web view, with a keyboard-first palette for everything.',
  },
]

/**
 * The headline numbers of the benchmark post, content/blog/arakun-vs-t3code-vs-orca-benchmark.mdx.
 * They hold for the version measured, so the home page says which. Change both together.
 */
export const benchmark = {
  slug: 'arakun-vs-t3code-vs-orca-benchmark',
  version: '0.18.1',
  setup: 'Linux, native Wayland, hardware GPU',
  compared: 'T3 Code v0.1.11 and Orca v1.4.269',
  launch: [
    { name: 'Arakun', value: 309 },
    { name: 'T3 Code', value: 779 },
    { name: 'Orca', value: 1451 },
  ],
  terminals: [
    { name: 'Arakun', value: 136 },
    { name: 'T3 Code', value: 912 },
    { name: 'Orca', value: 996 },
  ],
} as const

export const sessions = [
  {
    text: 'Opus 5.5 needs an answer in env/brave-otter.',
    time: 'now',
    tone: 'accent',
    label: 'Needs you',
  },
  {
    text: 'Droid finished in env/quiet-heron. 12 files changed.',
    time: '4 min ago',
    tone: 'success',
    label: 'Finished',
  },
  {
    text: 'OpenCode is running the project check in env/slow-lynx.',
    time: '6 min ago',
    tone: 'attention',
    label: 'Running',
  },
  {
    text: 'Workers AI failed in env/pale-finch. The check found 2 errors.',
    time: '19 min ago',
    tone: 'error',
    label: 'Failed',
  },
] as const

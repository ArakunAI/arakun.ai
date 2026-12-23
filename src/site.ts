/** Facts and links the whole site shares. Checked against github.com/ArakunAI/arakun. */
const org = 'https://github.com/ArakunAI'
const repo = `${org}/arakun`
const version = '0.48.0'
const release = `${repo}/releases/download/v${version}`

/** Supported coding agents and their Mintlify doc slugs under docs.arakun.dev. */
export const agents = [
  { name: 'Claude Code', slug: 'claude-code' },
  { name: 'Codex', slug: 'codex' },
  { name: 'Devin', slug: 'devin' },
  // Grok Build was the Cursor CLI, and its docs page kept the address.
  { name: 'Grok Build', slug: 'cursor' },
  { name: 'Droid', slug: 'droid' },
  { name: 'OpenCode', slug: 'opencode' },
  { name: 'Antigravity', slug: 'antigravity' },
  { name: 'Workers AI', slug: 'workers-ai' },
] as const

export const agentList =
  'Claude Code, Codex, Devin, Grok Build, Droid, OpenCode, Antigravity and Workers AI'

export const site = {
  name: 'Arakun',
  /**
   * Pages say `line` and `description` through messages/ (site_line, site_description,
   * and site_title for the tab). llms.txt and the Markdown copy use these two instead,
   * so they must match site_line and site_description in messages/en.json (a test checks).
   */
  line: 'The native app for Claude Code. No Electron.',
  /** The home page's description in search results, and the app's in its structured data. */
  description:
    'Arakun is the native desktop app for Claude Code. No Electron. Run agents side by side, each in its own git worktree, on Linux, macOS and Windows.',
  /** Absolute origin, for links that leave the site: og:image, canonical URLs. */
  url: 'https://arakun.ai',
  /** The day the home page last changed in substance, for the sitemap. */
  updated: '2026-12-21',
  /**
   * The fallback release, for when GitHub cannot be reached. Pages show the newest
   * release from GitHub instead (useLatest in src/components/ui.tsx).
   */
  version,
  released: 'December 22, 2026',
  license: 'AGPL-3.0',
  installUrl: 'https://arakun.ai/install',
  /** The docs, on Mintlify (docs/ in this repo). /docs/<page> here redirects to them. */
  /** The docs, rendered here from docs/ (src/docs-data.ts). Agents read `${docsUrl}/<slug>.md`. */
  docsUrl: 'https://arakun.ai/docs',
  /** arakun-server alone, for Linux machines with no display (src/routes/install-server.ts). */
  installServerUrl: 'https://arakun.ai/install-server',
  githubUrl: repo,
  /** Anthropic's own docs for Claude Desktop's Code tab, the source for /claude-code-desktop-app. */
  claudeDesktopDocsUrl: 'https://code.claude.com/docs/en/desktop',
  githubOrgUrl: org,
  issuesUrl: `${repo}/issues`,
  licenseUrl: `${repo}/blob/main/LICENSE`,
  releasesUrl: `${repo}/releases`,
  sourceUrl: `${repo}#build-from-source`,
  contributingUrl: `${repo}/blob/main/CONTRIBUTING.md`,
  /** Where SECURITY.md sends a security problem: a private advisory, never a public issue. */
  securityUrl: `${repo}/security/advisories/new`,
  privacyEmail: 'privacy@arakun.ai',
  salesEmail: 'sales@arakun.ai',
  supportEmail: 'support@arakun.ai',
  /** Each founder's own address, for the team on the about page and the contact form. */
  teamEmails: { 'karlo-aldrete': 'karlo@arakun.ai', 'rik-visser': 'rik@arakun.ai' },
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
 * link preview card (src/og-cards.ts) uses the same title and lead. A translated page's
 * text is in messages/ instead, and src/page-text.ts adds it here. `tab` is the
 * <title>: what search results and the browser tab show, so it names the page's topic.
 * `description` is for search results when the lead is too short for one (at least 70
 * characters). `updated` is the day the page last changed in substance, for the sitemap:
 * change it with the page.
 */
export const pages = {
  features: {
    path: '/features',
    updated: '2026-12-21',
  },
  download: {
    path: '/download',
    updated: '2026-11-30',
  },
  changelog: {
    path: '/changelog',
    updated: '2026-11-30',
    label: 'Changelog',
    tab: 'Arakun changelog: every release, newest first',
    title: 'What changed',
    lead: 'Every release, newest first.',
    description:
      'Every Arakun release, newest first: new features, fixes and changes to the native app for Claude Code, Codex, Devin, Grok Build and other coding agents.',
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
    updated: '2026-12-22',
    label: 'Privacy',
    tab: 'Privacy: what arakun.ai and the app collect · Arakun',
    title: 'Privacy',
    lead: 'What arakun.ai and the Arakun app collect, why, and how to say no.',
    description:
      'What arakun.ai and the Arakun app collect, why they collect it, who processes it and how to turn it off.',
  },
  about: {
    path: '/about',
    updated: '2026-12-21',
  },
  pro: {
    path: '/pro',
    updated: '2026-11-30',
  },
  help: {
    path: '/help',
    updated: '2026-12-05',
    label: 'Help',
    tab: 'Arakun help center: docs, chat and your tickets',
    title: 'How can we help?',
    lead: 'Find it in the docs, chat with the team while someone is online, or open a ticket and read our answer here.',
    description:
      'The Arakun help center: the docs by topic, a live chat with the team, the contact form and the tickets you opened.',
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
  claudeDesktopApp: {
    path: '/claude-code-desktop-app',
    updated: '2026-12-21',
    label: 'Claude Code desktop app',
    tab: 'Claude Code desktop app: an open source alternative · Arakun',
    title: 'Looking for a Claude Code desktop app?',
    lead: 'Anthropic’s Claude Desktop has a Code tab for it. Arakun is an independent, open source alternative that runs Claude Code next to other agents.',
    description:
      'Arakun is an independent, open source desktop app for Claude Code. Run it next to Codex and other agents on Linux, macOS and Windows.',
  },
  claudeGui: {
    path: '/claude-code-gui',
    updated: '2026-12-21',
    label: 'Claude Code GUI',
    tab: 'Claude Code GUI: sessions, diffs and notices · Arakun',
    title: 'Is there a GUI for Claude Code?',
    lead: 'Yes. Arakun puts Claude Code in a window: every session in a sidebar, each turn’s diff, and a notice when one needs you.',
    description:
      'Arakun is a native GUI for Claude Code: a session sidebar, diffs per turn, a commit and pull request flow, and notices when an agent needs an answer.',
  },
  claudeLinux: {
    path: '/claude-code-linux',
    updated: '2026-12-21',
    label: 'Claude Code on Linux',
    tab: 'Claude Code on Linux with a native GUI · Arakun',
    title: 'Claude Code on Linux, with a window of its own',
    lead: 'Linux is Arakun’s main platform: Wayland and X11, one install line, and a server build for machines with no display.',
    description:
      'Run Claude Code in a native Linux app. Arakun supports Wayland and X11, installs with one line, and has a headless server. x86_64 is supported, arm64 in beta.',
  },
  claudeWorktrees: {
    path: '/claude-code-worktrees',
    updated: '2026-12-21',
    label: 'Claude Code worktrees',
    tab: 'Claude Code worktrees: one session per branch · Arakun',
    title: 'How to run Claude Code in git worktrees',
    lead: 'Arakun gives every Claude Code session its own worktree and branch. Review each diff, then open the pull request.',
    description:
      'Run one Claude Code session per git worktree with Arakun: create it, review the diff, open the pull request and clean up, with several agents at once.',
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
/** Pages say `setup` and `compared` through messages/ (benchmark_setup, benchmark_compared). Change both. */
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
    text: 'Claude Code needs an answer in env/brave-otter.',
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

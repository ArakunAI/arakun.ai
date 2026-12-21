import { markdown as postBodies } from 'virtual:blog/markdown'
import { markdown as docsMarkdown } from 'virtual:docs/markdown'
import type { PostMeta } from '#/blog'
import { formatDay, getPost, postAuthors, postCategories, postPath, posts } from '#/blog'
import { routeLabel, topics } from '#/contact'
import { docsGroups, docsPages } from '#/docs'
import { DOCS_PATH, docPath } from '#/docs-data'
import { featureGroups, featureLink } from '#/features'
import type { LandingPage, LandingStep } from '#/landing-pages'
import { landingPages } from '#/landing-pages'
import { localPage } from '#/page-text'
import type { Release } from '#/releases'
import { listReleases } from '#/releases'
import { pageDescription, pageUrl } from '#/seo'
import { agentList, agents, benchmark, installCommands, pages, pillars, site } from '#/site'
import { proFeatures } from '#/waitlist'

const MARKDOWN_TYPES = new Set(['text/markdown', 'text/x-markdown'])
const HTML_TYPES = new Set(['text/html', 'application/xhtml+xml'])
const MARKDOWN_PATHS = new Set([
  '/',
  '/features',
  '/download',
  '/changelog',
  '/blog',
  '/privacy',
  '/about',
  '/pro',
  '/contact',
  '/help',
  ...landingPages.map((page) => pages[page.key].path),
])

function parseQuality(params: string[]): number {
  for (const param of params) {
    const [key, value] = param.trim().split('=')
    if (key?.toLowerCase() === 'q' && value !== undefined) {
      const parsed = Number(value)
      return Number.isFinite(parsed) ? Math.max(0, Math.min(1, parsed)) : 0
    }
  }
  return 1
}

/**
 * Whether an Accept header explicitly prefers Markdown over HTML (such as
 * `Accept: text/markdown` or `Accept: text/markdown, text/html;q=0.9`).
 * Respects RFC 9110 specificity (exact > type wildcard > global wildcard), so
 * `text/markdown;q=0.5, *` + `/*;q=1` still resolves to HTML.
 */
function maxQuality(entries: [string, number][], match: (type: string) => boolean): number | null {
  let best: number | null = null
  for (const [mediaType, q] of entries) {
    if (match(mediaType)) {
      best = best === null ? q : Math.max(best, q)
    }
  }
  return best
}

export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) {
    return false
  }
  const entries: [string, number][] = []
  for (const part of accept.split(',')) {
    const [rawType, ...params] = part.trim().split(';')
    const mediaType = rawType?.trim().toLowerCase()
    if (mediaType) {
      entries.push([mediaType, parseQuality(params)])
    }
  }

  const mdExact = maxQuality(entries, (t) => MARKDOWN_TYPES.has(t))
  if (mdExact === null || mdExact <= 0) {
    return false
  }
  const htmlQuality =
    maxQuality(entries, (t) => HTML_TYPES.has(t)) ??
    maxQuality(entries, (t) => t === 'text/*') ??
    maxQuality(entries, (t) => t === '*/*') ??
    0
  return mdExact >= htmlQuality
}

function normalizePath(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

export function hasMarkdownPage(pathname: string): boolean {
  const normalized = normalizePath(pathname)
  if (MARKDOWN_PATHS.has(normalized)) {
    return true
  }
  if (normalized.startsWith('/blog/')) {
    return getPost(normalized.slice('/blog/'.length)) !== undefined
  }
  return docsSlug(normalized) !== undefined
}

/** The docs page at a path: /docs is the home (docs/index.mdx), /docs/<slug> the rest. */
function docsSlug(normalized: string): string | undefined {
  if (normalized === DOCS_PATH) {
    return 'index'
  }
  const slug = normalized.startsWith(`${DOCS_PATH}/`)
    ? normalized.slice(DOCS_PATH.length + 1)
    : undefined
  return slug && slug !== 'index' && Object.hasOwn(docsMarkdown, slug) ? slug : undefined
}

/** Every docs page as one Markdown file, for /docs/llms-full.txt. */
export const docsFullMarkdown = () => Object.values(docsMarkdown).join('\n---\n\n')

// The privacy page's date, as the page writes it.
const privacyUpdated = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
}).format(new Date(pages.privacy.updated))

const agentLinks = agents
  .map((agent) => `- [${agent.name}](${site.docsUrl}/${agent.slug}.md)`)
  .join('\n')

/** A landing page (src/landing-pages.ts) as Markdown, with its links written out in full. */
function landingMarkdown(content: LandingPage) {
  const page = pages[content.key]
  const step = (item: LandingStep, i: number) =>
    `${i + 1}. **${item.title}.** ${item.body}${item.code && item.code !== 'install' ? `\n\n   \`\`\`\n   ${item.code}\n   \`\`\`` : ''}${item.code === 'install' ? `\n\n   \`\`\`\n   ${installCommands.sh}\n   \`\`\`` : ''}`
  const sections = content.sections.map((section) =>
    [
      `## ${section.title}`,
      ...(section.paragraphs ?? []),
      section.list?.map((item) => `- ${item}`).join('\n'),
      section.code ? `\`\`\`\n${section.code}\n\`\`\`` : undefined,
      section.steps?.map(step).join('\n'),
      ...(section.after ?? []),
    ]
      .filter((part) => part !== undefined)
      .join('\n\n')
  )
  const faq = content.faq.map((item) => `### ${item.q}\n\n${item.a}`).join('\n\n')
  const body = `# ${page.title}

> ${pageDescription(page)}

${sections.join('\n\n')}

## Questions

${faq}

Arakun is an independent project. It is not affiliated with, endorsed by or sponsored by Anthropic or OpenAI.

Install: [download](${pageUrl('/download')}). Docs: [${site.docsUrl}](${site.docsUrl}).
`
  return body.replaceAll('](/', `](${site.url}/`)
}

const staticBodies: Record<string, string> = {
  ...Object.fromEntries(
    landingPages.map((content) => [pages[content.key].path, landingMarkdown(content)])
  ),
  '/': `# ${site.name}

> ${site.description}

${site.name} is a native GPU-rendered Rust app (GPUI) for Linux, Windows and macOS, free and open source under ${site.license}.

## Install

- macOS and Linux: \`${installCommands.sh}\`
- Windows (PowerShell): \`${installCommands.powershell}\`
- Headless Linux server (arakun-server): \`${installCommands.server}\`

## Why ${site.name}

${pillars.map((pillar) => `- **${pillar.title}:** ${pillar.body}`).join('\n')}

## Speed

${site.name} v${benchmark.version} opens a project in ${benchmark.launch[0].value} ms and uses ${benchmark.terminals[0].value} MiB with 10 live terminals, against ${benchmark.compared} on ${benchmark.setup}. Method and full numbers: ${pageUrl(`/blog/${benchmark.slug}`)}

## Supported agents

${agentLinks}

## Links

- [Features](${pageUrl('/features')})
- [Download](${pageUrl('/download')})
- [Changelog](${pageUrl('/changelog')})
- [Docs](${site.docsUrl}) ([llms.txt](${site.docsUrl}/llms.txt))
- [GitHub](${site.githubUrl})
`,
  '/features': `# ${localPage('features').title}

> ${pageDescription(localPage('features'))}

${featureGroups
  .map(
    (group) =>
      `## ${group.title}\n\n${group.lead}\n\n${group.items
        .map((item) => `- [${item.title}](${featureLink(item)}): ${item.body}`)
        .join('\n')}`
  )
  .join('\n\n')}

## Supported agents

${agentLinks}

Full documentation: ${site.docsUrl} (${site.docsUrl}/llms.txt).
`,
  '/blog': `# ${pages.blog.title}

> ${pageDescription(pages.blog)}

${posts
  .map(
    (post) =>
      `- [${post.title}](${pageUrl(postPath(post.slug))}) (${post.published}; ${postCategories(post)
        .map((category) => category.label)
        .join(', ')}): ${post.description}`
  )
  .join('\n')}
`,
  '/download': `# ${localPage('download').title}

> ${pageDescription(localPage('download'))}

## One-line install

- macOS (Apple silicon) and Linux: \`${installCommands.sh}\`
- Windows (PowerShell): \`${installCommands.powershell}\`
- Linux server (arakun-server): \`${installCommands.server}\`

Latest releases and checksums: ${site.releasesUrl}
Install guide: ${site.docsUrl}/install.md
`,
  '/about': `# ${localPage('about').title}

> ${pageDescription(localPage('about'))}

## Why

We met online in October 2026, in the PostHog developer community. We both ran coding agents every day, and soon several at once. It got messy fast: terminal tabs everywhere, agents editing the same files, and every agent with its own app. We wanted one fast, native window where any agent works on its own git worktree. Open source, so nobody can lock you in. That became ${site.name}.

## Team

- **Karlo Aldrete**, Founder, Mexico: ${site.teamEmails['karlo-aldrete']}
- **Rik Visser**, Co-founder, Netherlands: ${site.teamEmails['rik-visser']}

## History

- October 2026: we meet in the PostHog developer community.
- November 14, 2026: the first commit, and v0.1.0 the same day.
- Every release since: ${pageUrl('/changelog')}

## What we believe

- **Native and fast:** one Rust binary that draws its own window on the GPU.
- **Open source:** free under ${site.license}. Nobody can lock you in.
- **Any agent:** ${agentList}.
- **Your code stays yours:** ${site.name} never sends your code, prompts or replies. Reports stay off until you say yes.

## Contact

- Support: ${site.supportEmail}
- Source and issues: ${site.githubUrl}
- Contributing guide: ${site.contributingUrl}
`,
  '/pro': `# ${localPage('pro').title}

> ${pageDescription(localPage('pro'))}

Arakun Pro has no price yet. Join the waitlist at ${pageUrl('/pro')}: waitlist members get early access for free and hear the price first.

## What Pro adds

${proFeatures.map((feature) => `- **${feature.name}:** ${feature.body}`).join('\n')}

## The app stays free

Pro pays for what runs on our servers. Everything on your own computer stays free and open source under ${site.license}.
`,
  '/privacy': `# ${pages.privacy.title}

> ${pageDescription(pages.privacy)}

## Who runs this site

arakun.ai is run by ${site.operator.name}, ${site.operator.address}. ${site.operator.name} is also responsible for the reports the Arakun app sends. Questions about your data go to ${site.privacyEmail}.

## Without your consent

Until you accept the cookie banner, the site sets no analytics cookie; PostHog counts your visit without one (see Analytics). The site keeps two things in local storage that never leave your browser: your banner choice and your light or dark theme. If you pick a language at the bottom of a page, a cookie (\`lang\`) remembers it for a year, so the site opens in that language next time. Cloudflare runs the site and sees each request, including your IP address, to deliver the page and prevent abuse. Cloudflare also tells the site which country a request comes from, so a first visit opens in that country's language; the site does not keep it.

## Analytics

With or without consent, PostHog collects pages visited and referrer, clicked links and buttons (never what you type), how far down a page you scroll and which parts you reach, browser, OS, screen size, rough location (country and city), page load speed, and page errors. Without consent, PostHog stores nothing in your browser: its servers tell visits apart by a hash of your IP and browser with a key that changes daily, keeping only the hash, so a visit can't be tied to you or your other days. If you say no, PostHog keeps only that answer in local storage. If you accept, PostHog stores a cookie with a random id instead. Either way it uses your IP to estimate location without keeping it, does not record your screen, and builds no name/email profile. Data is never sold or used for ads.

## Error reports from the server

When the site server fails, it reports the URL path without query, request kind, and error to PostHog (with or without consent). No cookie, IP address, or browser is sent; if you accepted analytics, your PostHog id is included.

## Download and install counts

When you download Arakun from this site or run the install script (which downloads Arakun through this site too), the site server counts it (with or without consent): file and version, the page and the part of it you clicked, and the referring site's name only. For the install script it notes whether curl, wget, PowerShell, or a browser fetched it. No cookie, IP address, or browser is sent; if you accepted analytics, your PostHog id is included.

## In the Arakun app

The app sends nothing until you answer on first launch ("Send crash reports and usage counts?"). Both options stay off until you agree:

- **Crash reports:** error message and stack trace (with home folder replaced by \`~\` and paths, links, emails, and keys/tokens stripped). Agent errors include agent name and version, fixed error category, failed step, error/exit code, and whether the session folder still exists — never the error text.
- **Usage counts:** app launched, session started (agent name), agent turn finished, project added, environment created, built-in view opened, and browser tab opened.

Every crash report and usage count includes app version, OS, CPU architecture, and a random \`telemetry-id\` stored locally (not tied to any account; crash reports and usage counts never include prompts, replies, file contents, URLs, or project names).

## Feedback and surveys in the app

- **Feedback forms:** Send Feedback or error prompts send your written answers when you press Send, plus error category, agent name, and crash report link when applicable. Email is optional and used only to reply.
- **Surveys:** shown only with usage counts on, at most once per launch, fetched without your id.
- **Feedback from agents:** only with usage counts on, at most five times per hour per environment, with paths, links, emails, and tokens stripped before leaving your computer.
- Public GitHub issues created from feedback never include your email address or telemetry id.

## The Arakun Pro waitlist

If you join the waitlist at ${pageUrl('/pro')}, we store your email address, the features you ticked and the time you joined in PostHog, only to tell you about Arakun Pro and decide what to build first. It works without the cookie banner and sends nothing about your visit. It stays until you ask us to remove it or we close the waitlist.

## The contact form

The form at ${pageUrl('/contact')} sends your message, and the name, email address and company you give, to the place that answers it. It works without the cookie banner and sends nothing about your visit.

- **Help:** a ticket in our support inbox in PostHog, so we can answer by email.
- **Bugs and feature ideas:** a customer request in Linear, with your email if you gave it. Its issue holds your message with links, email addresses, keys and file paths removed, and may become a public GitHub issue; it never holds your email.
- **Sales, privacy and the founders:** an email to that address, sent through Cloudflare, with your address to reply to.

Before a message leaves the site, anything that looks like a key or a token is taken out. To stop floods, the site counts the messages from each IP address over a minute. That count is not stored.

## The support chat

Until you choose to talk to a person, the chat's assistant answers. Your questions go through our server to Mintlify, Inc. in the United States, which answers them from the docs. Your name, email address and IP address do not go with them.

The chat in the corner of each page sends your messages, and the email address if you give one, to our support inbox in PostHog, with the page you started on. It works without the cookie banner: nothing is sent until you write, and nothing about your visit goes with it. Your browser keeps two random ids and the conversation's id in local storage (\`support-chat\`), so you find the conversation on the next page. They are not your analytics id.

## Legal basis, storage and retention

Site analytics with PostHog's cookie, app crash reports, usage counts, feedback, surveys, the waitlist, the contact form and the support chat rely on consent (GDPR Art. 6(1)(a)); analytics without a cookie, server error reports and download and install counts rely on legitimate interest (Art. 6(1)(f)). Data is stored by PostHog, Inc. in the United States under a DPA (Data Privacy Framework + EU SCCs); public GitHub issues live on GitHub, Inc. servers in the United States; Linear Orbit, Inc. stores feedback and contact form requests in the United States under a DPA (EU SCCs); Cloudflare, Inc. delivers contact form emails to our inboxes under its DPA. PostHog data and cookies are kept for one year; GitHub issues, Linear requests and contact form messages stay until deleted on request.

## Your choices

- Change site consent at any time via Cookies in the footer. Saying no deletes PostHog's cookie; your visits are then counted without one.
- Toggle Crash reports and Usage counts in Settings > Privacy in the app, or set \`DO_NOT_TRACK=1\` or \`ARAKUN_TELEMETRY=0\`.
- Delete \`telemetry-id\` to reset your id, or email ${site.privacyEmail} to inspect or delete data. EU/UK visitors may also complain to their data protection authority.

Last updated ${privacyUpdated}. Full page: ${pageUrl('/privacy')}
`,
  '/help': `# ${pages.help.title}

> ${pageDescription(pages.help)}

## Start in the docs

${docsGroups.map((group) => `- **${group.group}:** ${group.pages.map((slug) => `[${docsPages[slug]?.title ?? slug}](${pageUrl(docPath(slug))})`).join(', ')}`).join('\n')}

All docs: ${pageUrl(DOCS_PATH)}

## Talk to a person

- Chat with the team on any page of ${site.url}. A person answers while one of us is online. When nobody is, your message becomes a ticket and we answer by email.
- Send a message with the form at ${pageUrl('/contact')}.
- Read your tickets and answer them at ${pageUrl('/help/tickets')}. The link in any of our emails about a ticket opens it.
- Or write to ${site.supportEmail}.
`,
  '/contact': `# ${pages.contact.title}

> ${pageDescription(pages.contact)}

Use the form at ${pageUrl('/contact')}: pick what your message is about and answer a few short questions. Each topic goes to its own place:

${topics.map((topic) => `- **${topic.label}:** ${routeLabel(topic)}. ${topic.hint}`).join('\n')}

Help questions open a ticket in our support inbox, and we answer by email. Bug reports and feature ideas become customer requests in our issue tracker (Linear).

## Other ways to reach us

- Help: ${site.supportEmail}
- Sales: ${site.salesEmail}
- Privacy: ${site.privacyEmail}
- Bugs and ideas in the open: ${site.issuesUrl}
- Security problems, privately: ${site.securityUrl}
`,
}

function postMarkdown(post: PostMeta): string {
  const byline = postAuthors(post)
    .map((author) => author.name)
    .join(', ')
  const filed = postCategories(post)
    .map((category) => category.label)
    .join(', ')
  return `# ${post.title}

> ${post.description}

By ${byline} · ${formatDay(post.published)} · ${post.readingMinutes} min read · ${filed}

${postBodies[post.slug] ?? ''}

---

${postAuthors(post)
  .map((author) => `**${author.name}** (${author.role}): ${author.bio}`)
  .join('\n\n')}
`
}

function formatRelease(release: Release): string {
  const date = release.publishedAt ? release.publishedAt.slice(0, 10) : ''
  const heading = date ? `## ${release.tag} (${date})` : `## ${release.tag}`
  const details = release.note
    ? release.note.changes.map(([area, change]) => `- **${area}:** ${change}`).join('\n')
    : release.body.trim() || 'This release has no written notes.'
  return `${heading}\n\n${details}\n\nGitHub: ${release.url}`
}

async function changelogMarkdown(): Promise<string> {
  const releases = await listReleases()
  const entries = releases.map(formatRelease).join('\n\n')
  return `# ${pages.changelog.title}\n\n> ${pageDescription(pages.changelog)}\n\n${entries}\n`
}

/** Markdown representation for core site pages, or null for non-page routes. */
export async function pageMarkdown(pathname: string): Promise<string | null> {
  const normalized = normalizePath(pathname)
  if (normalized === '/changelog') {
    return await changelogMarkdown()
  }
  if (normalized.startsWith('/blog/')) {
    const post = getPost(normalized.slice('/blog/'.length))
    return post ? postMarkdown(post) : null
  }
  const slug = docsSlug(normalized)
  if (slug) {
    return docsMarkdown[slug] ?? null
  }
  return staticBodies[normalized] ?? null
}

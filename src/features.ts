import { docPath } from '#/docs-data'
import { site } from '#/site'

/**
 * The features page and its Markdown copy (src/markdown.ts), grouped like the docs'
 * navigation. Each item says what a docs page explains, so keep them in step when a
 * page changes. `doc` is a page under docs.arakun.dev; `href` is a full link instead.
 */
export interface FeatureItem {
  body: string
  doc?: string
  href?: string
  title: string
}

export interface FeatureGroup {
  id: string
  items: FeatureItem[]
  lead: string
  title: string
}

export const featureGroups: FeatureGroup[] = [
  {
    id: 'run',
    title: 'Run agents',
    lead: 'Pick an agent and write the task. Arakun makes the worktree and names the branch.',
    items: [
      {
        title: 'Start a session',
        body: 'Set it up, add a project, pick an agent and write the task.',
        doc: 'start-a-session',
      },
      {
        title: 'Projects and worktrees',
        body: 'Add or clone a project and give each session its own worktree. Arakun archives and cleans up what is done.',
        doc: 'projects-and-worktrees',
      },
      {
        title: 'Sessions and tabs',
        body: 'Every session is in the sidebar. Pin the ones you want in the title bar, and act on several at once.',
        doc: 'arrange-sessions-and-tabs',
      },
      {
        title: 'Headless agents',
        body: 'An agent in its own process keeps going with the window closed, in a sandbox, with a policy for what needs your approval.',
        doc: 'headless-agents',
      },
      {
        title: 'Memory',
        body: 'Agents remember what they learned about a project and about you. Read it, search it or turn it off.',
        doc: 'memory',
      },
    ],
  },
  {
    id: 'review',
    title: 'Review',
    lead: 'Nothing ships until you have read it.',
    items: [
      {
        title: 'Review the work',
        body: 'Read the diff of each turn, commit, and open and finish the pull request.',
        doc: 'review-the-work',
      },
      {
        title: 'The project check',
        body: 'One command per project, such as npm test. It runs after each turn that edits files, and a failure goes back to the agent.',
        doc: 'run-the-project-check',
      },
      {
        title: 'The GitHub tab',
        body: 'Open pull requests, follow CI and answer reviews. Hand conflicts, comments and failed checks to an agent.',
        doc: 'github',
      },
      {
        title: 'Review drafts',
        body: 'An agent reviews a pull request and saves its review as a draft. Nothing is posted until you post it.',
        doc: 'leave-a-review-draft',
      },
    ],
  },
  {
    id: 'notices',
    title: 'Know what they are doing',
    lead: 'Work somewhere else. Arakun tells you when an agent is done or needs you.',
    items: [
      {
        title: 'Dynamic Island',
        body: 'Shows what the agents of every project are doing, and a card when one finishes, fails or needs you.',
        doc: 'dynamic-island',
      },
      {
        title: 'Inbox',
        body: 'Every notice Arakun has shown, in the sidebar, grouped by day.',
        doc: 'inbox',
      },
      {
        title: 'Phone remote',
        body: 'Follow sessions from a phone, send prompts and answer the agent, over your network, Tailscale or an encrypted relay.',
        doc: 'phone-remote',
      },
    ],
  },
  {
    id: 'palette',
    title: 'The palette',
    lead: 'One box finds everything and runs every command.',
    items: [
      {
        title: 'The palette',
        body: 'Search sessions, files, pull requests and memory from one box. Pin what you open most, and set reminders and to-dos.',
        doc: 'the-palette',
      },
      {
        title: 'Keyboard shortcuts',
        body: 'Keys for sessions, tabs, panes, the composer, the palette and the GitHub tab.',
        doc: 'keyboard-shortcuts',
      },
      {
        title: 'More tabs',
        body: 'Tabs for usage and plan limits, PostHog, Cloudflare, Linear, Doop, the Marketplace, artifacts and automations.',
        doc: 'more-tabs',
      },
    ],
  },
  {
    id: 'command',
    title: 'Agents can use the app',
    lead: 'The arakun command works from your terminal and from an agent.',
    items: [
      {
        title: 'The arakun command',
        body: 'It acts on the environment of the folder you run it in.',
        doc: 'the-arakun-command',
      },
      {
        title: 'Pages and files',
        body: 'arakun browse and arakun open show a page or a file beside the chat. arakun page lets an agent drive the page.',
        doc: 'open-pages-and-files',
      },
      {
        title: 'Terminals',
        body: 'arakun run starts a dev server in a terminal you can see. arakun logs reads its output or waits for it.',
        doc: 'read-a-terminal',
      },
      {
        title: 'Shorter output',
        body: 'arakun shrink runs a command and returns a short summary. The whole output goes to a file.',
        doc: 'shrink-command-output',
      },
      {
        title: 'Web pages',
        body: 'arakun fetch and arakun crawl read a page or a whole site as Markdown, loaded in a real browser.',
        doc: 'fetch-web-pages',
      },
    ],
  },
  {
    id: 'customize',
    title: 'Make it yours',
    lead: 'Change how it looks while you work, and see each change at once.',
    items: [
      {
        title: 'Customize',
        body: 'Colors, shape and the sidebar in one panel. Share a look as one line, and calm the motion.',
        doc: 'customize',
      },
      {
        title: 'Redacted mode',
        body: 'Before a stream, a demo or a screen share, Arakun hides emails, tokens, addresses and names.',
        doc: 'redacted-mode',
      },
    ],
  },
  {
    id: 'anywhere',
    title: 'Run it anywhere',
    lead: `Linux, Windows and macOS, a server with no screen, and the source under ${site.license}.`,
    items: [
      {
        title: 'Server',
        body: 'Arakun without a window, on a build box or a VPS. Follow its sessions from your other devices.',
        doc: 'server',
      },
      {
        title: 'Install and updates',
        body: 'One line in a terminal. Arakun updates itself, and can follow nightly builds.',
        doc: 'updates',
      },
      {
        title: 'Open source',
        body: `Free under ${site.license}. Read it, build it, change it.`,
        href: site.githubUrl,
      },
      {
        title: 'What it sends',
        body: 'Crash reports and usage counts go out only if you allow them. See exactly what they hold.',
        doc: 'crash-reports',
      },
    ],
  },
]

export const featureLink = (item: FeatureItem) => item.href ?? docPath(item.doc ?? 'index')

import { Bot, Compass, LayoutPanelLeft, Palette, Radar, Rocket, Terminal } from 'lucide-static'

/**
 * The docs pages the help center starts from, and its Markdown copy and link card with it.
 * Kept by hand: the docs are a site of their own (ArakunAI/docs), so a page that is renamed
 * there needs its slug and title changed here.
 */
export const helpDocs: {
  group: string
  /** A lucide icon, as SVG markup. */
  icon: string
  pages: { slug: string; title: string }[]
}[] = [
  {
    group: 'Get started',
    icon: Rocket,
    pages: [
      { slug: 'index', title: 'Overview' },
      { slug: 'install', title: 'Install Arakun' },
      { slug: 'updates', title: 'Update Arakun' },
      { slug: 'start-a-session', title: 'Start a session' },
    ],
  },
  {
    group: 'Workspace',
    icon: LayoutPanelLeft,
    pages: [
      { slug: 'projects-and-worktrees', title: 'Manage projects and worktrees' },
      { slug: 'arrange-sessions-and-tabs', title: 'Arrange sessions and tabs' },
      { slug: 'the-palette', title: 'Use the palette' },
    ],
  },
  {
    group: 'Agents',
    icon: Bot,
    pages: [
      { slug: 'claude-code', title: 'Claude Code' },
      { slug: 'codex', title: 'Codex' },
      { slug: 'opencode', title: 'OpenCode' },
      { slug: 'acp-registry-agents', title: 'ACP registry' },
    ],
  },
  {
    group: 'The arakun command',
    icon: Terminal,
    pages: [
      { slug: 'the-arakun-command', title: 'How the command works' },
      { slug: 'run-the-project-check', title: 'Run the project check' },
      { slug: 'leave-a-review-draft', title: 'Leave a review draft' },
    ],
  },
  {
    group: 'Know what they are doing',
    icon: Radar,
    pages: [
      { slug: 'dynamic-island', title: 'Dynamic Island' },
      { slug: 'inbox', title: 'Inbox' },
      { slug: 'phone-remote', title: 'Phone remote' },
    ],
  },
  {
    group: 'Go further',
    icon: Compass,
    pages: [
      { slug: 'keyboard-shortcuts', title: 'Keyboard shortcuts' },
      { slug: 'server', title: 'Server' },
      { slug: 'crash-reports', title: 'Crash reports, usage counts and feedback' },
    ],
  },
  {
    group: 'Make it yours',
    icon: Palette,
    pages: [
      { slug: 'customize', title: 'Make it yours' },
      { slug: 'redacted-mode', title: 'Hide private details' },
    ],
  },
]

import type { ShotName } from '#/components/ui'
import { docPath } from '#/docs-data'
import { agentList, installCommands, pages, site } from '#/site'

/**
 * The pages people find by searching for Claude Code: what each says, as data, so the
 * route (src/components/landing.tsx) and the Markdown copy (src/markdown.ts) read one
 * text. They are English only, like the changelog. Text may hold `code`, [links](/path)
 * and **bold**; see inline() in src/components/landing.tsx.
 *
 * Every claim about Arakun is in the docs (docs/), on the download page or in
 * src/site.ts. Keep it that way: no speed numbers, no counts of stars or downloads, and
 * nothing about what another app lacks.
 */

/** A part of a real capture, as ShotCrop takes it. */
export interface LandingShot {
  h: number
  maxWidth?: number
  name: ShotName
  w: number
  x: number
  y: number
}

export interface LandingStep {
  body: string
  /** `install` shows the install line; any other text is a command to run. */
  code?: string
  title: string
}

export interface LandingSection {
  /** Text after the list and steps. */
  after?: string[]
  /** A command to copy, after the paragraphs and the list. */
  code?: string
  id: string
  list?: string[]
  paragraphs?: string[]
  shot?: LandingShot
  steps?: LandingStep[]
  title: string
}

export interface LandingQuestion {
  a: string
  q: string
}

export type LandingKey = 'claudeDesktopApp' | 'claudeGui' | 'claudeLinux' | 'claudeWorktrees'

export interface LandingPage {
  faq: LandingQuestion[]
  key: LandingKey
  sections: LandingSection[]
}

const docs = (slug: string) => docPath(slug)

const appCrop: LandingShot = { name: 'app', x: 0.187, y: 0.055, w: 0.62, h: 0.6 }
const diffCrop: LandingShot = { name: 'diff', x: 0.187, y: 0.055, w: 0.62, h: 0.42 }
const paletteCrop: LandingShot = { name: 'palette', x: 0.154, y: 0.161, w: 0.692, h: 0.668 }

const installStep = (body: string): LandingStep => ({
  title: 'Install Arakun',
  body,
  code: 'install',
})

export const landingPages: LandingPage[] = [
  {
    key: 'claudeDesktopApp',
    sections: [
      {
        id: 'what',
        title: 'What Arakun is',
        paragraphs: [
          `Anthropic’s Claude Desktop has a Code tab for Claude Code, described in [Anthropic’s docs](${site.claudeDesktopDocsUrl}). Arakun is an independent alternative: an open source app made by a separate team, not affiliated with Anthropic.`,
          `Arakun is written in Rust with GPUI and drawn on the GPU. It is not built on Electron. It is free under ${site.license}, and [the source is on GitHub](${site.githubUrl}). Linux is the main platform. Windows and macOS are in beta.`,
          `It runs Claude Code, and ${agentList.replace('Claude Code, ', '')}, side by side. Arakun does not bundle the agents, so you install the ones you want.`,
        ],
        shot: appCrop,
      },
      {
        id: 'claude-code',
        title: 'How it runs Claude Code',
        paragraphs: [
          'Arakun runs Claude Code through the ACP adapter `@agentclientprotocol/claude-agent-acp`. The adapter brings its own Claude Code, so you don’t need the `claude` command installed. Claude Code runs on your claude.ai plan or an API key.',
        ],
        list: [
          'Your skills, hooks, plugins, MCP servers, `CLAUDE.md` and permission rules work as they do in the terminal.',
          'A menu next to the composer picks the model, the reasoning level and Fast mode. A chip sets the permission mode, Plan mode included.',
          'The Usage tab shows token use and cost, and on a plan, the 5-hour and weekly limits.',
          'A turn that a usage limit stops continues by itself after the limit resets, while Arakun stays open.',
        ],
        after: [`The details are in [Claude Code in the docs](${docs('claude-code')}).`],
      },
      {
        id: 'set-up',
        title: 'Set it up',
        steps: [
          installStep('Run the line below, or pick a build on the [download page](/download).'),
          {
            title: 'Install Node.js',
            body: 'Arakun needs Node.js with `npm` once, to install the Claude Code adapter. The first Claude Code session asks before it installs anything.',
          },
          {
            title: 'Sign in',
            body: 'Open Settings › Connections and click **Sign in** on the Claude Code row, or press Ctrl+K and pick **Sign in to Claude Code**. If you already signed in with `claude`, Arakun finds it in `~/.claude`.',
          },
          {
            title: 'Start a session',
            body: 'In your project’s folder, run `arakun .`. Press Ctrl+T, write the task and press Enter.',
          },
        ],
      },
      {
        id: 'more',
        title: 'What else it does',
        list: [
          `Every session runs in its own git worktree, so agents don’t step on each other. See [Claude Code worktrees](${pages.claudeWorktrees.path}).`,
          `A window with a sidebar of sessions, a diff per turn and a palette. See the [Claude Code GUI](${pages.claudeGui.path}).`,
          'A Dynamic Island and an Inbox tell you when a session finishes, fails or needs an answer. A phone remote lets you follow sessions away from the desk.',
        ],
      },
    ],
    faq: [
      {
        q: 'Is there an official desktop app for Claude Code?',
        a: `Yes. Anthropic’s Claude Desktop has a Code tab for Claude Code, documented in [Anthropic’s Claude Code docs](${site.claudeDesktopDocsUrl}). Arakun is an independent, open source alternative, and it is not affiliated with Anthropic.`,
      },
      {
        q: 'What is Arakun?',
        a: 'Arakun is a free, open source desktop app for coding agents. It runs Claude Code, Codex and other agents side by side, each session in its own git worktree, on Linux, macOS and Windows.',
      },
      {
        q: 'Do I need a separate account to use Claude Code in Arakun?',
        a: 'No. Arakun has no account of its own for Claude Code. Claude Code runs on your claude.ai plan or an API key, and Arakun reads what Claude Code saves in `~/.claude`.',
      },
      {
        q: 'Is Arakun built on Electron?',
        a: 'No. Arakun is written in Rust with GPUI and drawn on the GPU, so it is a native app and not a web view.',
      },
      {
        q: 'Which systems does Arakun run on?',
        a: 'Linux is the main platform, on Wayland and X11. Windows and macOS are in beta. The [download page](/download) has the build for each.',
      },
    ],
  },
  {
    key: 'claudeGui',
    sections: [
      {
        id: 'what',
        title: 'What a GUI adds to Claude Code',
        paragraphs: [
          'Claude Code runs in a terminal. Arakun is a window around it, with the same Claude Code underneath, so your skills, hooks, MCP servers and `CLAUDE.md` still apply. It adds what a terminal has no room for.',
        ],
        list: [
          '**A sidebar of sessions.** Every session is listed, and you can pin the ones you want in the title bar.',
          '**A diff per turn.** The transcript shows what each turn changed, including changes made by shell commands. The Changes tab lists what is staged and what is not.',
          '**Notices.** A card on the Dynamic Island shows when a session finishes, fails or needs an answer. The Inbox keeps every notice.',
          '**A project check.** A command such as `npm test` runs after each turn that edits files. When it fails, the end of its output goes back to Claude Code.',
          '**Commit and pull request.** The commit dialog writes a message in the style of your last commits. The pull request chip opens the pull request.',
        ],
        shot: diffCrop,
      },
      {
        id: 'keyboard',
        title: 'Drive it from the keyboard',
        paragraphs: [
          'Press Ctrl+K for the palette: sessions, commands, settings, pull requests, files and memory in one box. Ctrl+T starts a session. Terminals, pages and files open as tabs beside the chat.',
          'Customize sets the color scheme, the contrast, the grays and the diff colors.',
        ],
        shot: paletteCrop,
        after: [`The shortcuts are in [Keyboard shortcuts](${docs('keyboard-shortcuts')}).`],
      },
      {
        id: 'first-session',
        title: 'Your first session in the GUI',
        steps: [
          installStep('Run the line below, then start Arakun.'),
          {
            title: 'Add your project',
            body: 'In its folder, run `arakun .`, or press Ctrl+O and pick it from the list.',
          },
          {
            title: 'Pick Claude Code',
            body: 'Press Ctrl+T. The strip of agent icons under the composer switches agents, and the menu next to it picks the model.',
          },
          {
            title: 'Write the task',
            body: 'Press Enter to send. Arakun makes a worktree for the session when you send the first prompt.',
          },
          {
            title: 'Read what changed',
            body: 'Open the Changes tab to read each file’s diff, then commit from there.',
          },
        ],
      },
      {
        id: 'terminal',
        title: 'If you still like the terminal',
        paragraphs: [
          'Arakun has terminals as tabs. `arakun agent new --model claude/<model> <prompt>` starts a Claude Code session from any terminal, and the session shows in the app and asks for permissions there.',
          'Commands that only make sense in the terminal app, such as `/clear`, `/cost` and `/login`, are left out. The status line and keybindings from your Claude Code settings don’t apply in Arakun.',
        ],
      },
    ],
    faq: [
      {
        q: 'Is there a GUI for Claude Code?',
        a: 'Yes. Arakun is an independent, open source GUI that runs Claude Code, with a sidebar of sessions, a diff for each turn and notices when a session needs you. It is not affiliated with Anthropic.',
      },
      {
        q: 'Do I still need the claude command?',
        a: 'No. Arakun runs Claude Code through an adapter that brings its own copy. It uses the `claude` on your `PATH` only when its own is missing.',
      },
      {
        q: 'Do my Claude Code settings carry over?',
        a: 'Yes. The adapter loads your user, project and local settings, so skills, hooks, plugins, MCP servers, `CLAUDE.md` and permission rules work as they do in the terminal. The status line and keybindings do not apply.',
      },
      {
        q: 'How do I see what Claude Code changed?',
        a: 'Each turn’s diff shows in the transcript. The Changes tab lists the staged and unstaged files, and a file’s diff opens in a tab of its own.',
      },
      {
        q: 'How do I know when Claude Code needs me?',
        a: 'A card on the Dynamic Island shows when a session finishes, fails or needs an answer, and the Inbox keeps every notice. Arakun also has a phone remote that follows sessions over your network, Tailscale or an encrypted relay.',
      },
    ],
  },
  {
    key: 'claudeLinux',
    sections: [
      {
        id: 'support',
        title: 'Linux is the main platform',
        paragraphs: [
          'Arakun runs on Wayland and X11. The x86_64 build is supported and the arm64 build is in beta. It is a native Rust app drawn on the GPU through Vulkan, not a web view.',
          'It needs:',
        ],
        list: [
          'glibc 2.35 or newer: Ubuntu 22.04+, Debian 12+ or Fedora 36+.',
          'A Vulkan driver.',
          'The usual desktop libraries: libxkbcommon, Wayland or X11, fontconfig and freetype.',
        ],
        after: [
          'Without a GPU, as in a VM, Mesa’s software Vulkan driver works, only slower. That is `mesa-vulkan-drivers` on Debian, Ubuntu and Fedora, and `vulkan-swrast` on Arch.',
        ],
        shot: appCrop,
      },
      {
        id: 'install',
        title: 'Install it',
        steps: [
          installStep(
            'It picks the build for your machine, x86_64 or arm64, and checks it against `SHA256SUMS`. It installs for your user: `~/.local/bin/arakun`, and a launcher entry and icons under `~/.local/share`.'
          ),
          {
            title: 'Or download the archive',
            body: `Take the x86_64 or arm64 \`.tar.gz\` from the [download page](/download), or from [the releases on GitHub](${site.releasesUrl}).`,
          },
          {
            title: 'Check your setup',
            body: 'Run `arakun doctor`. It checks each agent and its sign-in, Node.js, `git`, `gh`, and on Linux `bwrap`, the desktop and a Vulkan driver, and prints the command that fixes what is missing.',
            code: 'arakun doctor',
          },
          {
            title: 'Add Claude Code',
            body: `Arakun does not bundle agents. Follow [Claude Code in the docs](${docs('claude-code')}) to install its adapter and sign in, then run \`arakun .\` in a project.`,
          },
        ],
      },
      {
        id: 'updates',
        title: 'Updates and removal',
        paragraphs: [
          'A release asks GitHub for a newer one every 6 hours and installs it when you quit. Turn that off in Settings › General › Updates, or run `arakun update` yourself.',
          'To remove it, delete what it installed:',
        ],
        code: 'rm -rf ~/.local/bin/arakun ~/.local/share/arakun/cef ~/.local/share/applications/arakun.desktop ~/.local/share/icons/hicolor/*/apps/arakun.*',
      },
      {
        id: 'server',
        title: 'No display? Install the server',
        paragraphs: [
          'On a Linux machine with no display, such as a VPS or a build box, install `arakun-server` alone. It needs glibc 2.35 or newer and none of the desktop libraries.',
        ],
        code: installCommands.server,
        after: [
          `It also installs what the server runs agents with, if it is missing: git and gh, Node.js 22, and Claude Code. Run \`claude\` once to sign in. Then follow its sessions from your other devices. See [Server](${docs('server')}).`,
        ],
      },
      {
        id: 'notes',
        title: 'Linux notes',
        list: [
          'Arakun keeps keys and tokens in a Secret Service on the session bus, such as gnome-keyring, KWallet or KeePassXC. Without one, it keeps them in `secrets.json` in `~/.local/share/arakun`, which only you can read.',
          'The Dynamic Island works on Wayland with a compositor that has the wlr-layer-shell protocol, such as Hyprland or Sway. It doesn’t work on X11.',
          '`bwrap` is optional. Arakun uses it for headless and sandboxed agents.',
        ],
      },
    ],
    faq: [
      {
        q: 'Which Linux distributions does Arakun support?',
        a: 'Arakun needs glibc 2.35 or newer, which means Ubuntu 22.04+, Debian 12+ or Fedora 36+, plus a Vulkan driver and Wayland or X11.',
      },
      {
        q: 'Does Arakun run on Wayland?',
        a: 'Yes. Linux is the main platform, on Wayland and X11. The Dynamic Island needs Wayland with the wlr-layer-shell protocol, such as Hyprland or Sway.',
      },
      {
        q: 'Is there an arm64 build for Linux?',
        a: 'Yes, in beta. The install line picks it on an arm64 machine. Linux arm64 builds start at v0.5.0.',
      },
      {
        q: 'Can I run it in a VM or on a machine without a GPU?',
        a: 'Yes. Mesa’s software Vulkan driver works, only slower. Install `mesa-vulkan-drivers` on Debian, Ubuntu and Fedora, or `vulkan-swrast` on Arch.',
      },
      {
        q: 'Can I run Claude Code on a Linux server with no display?',
        a: 'Yes. Install `arakun-server` with its own install line. It keeps sessions running while nothing is connected, and you answer permission prompts from your other devices.',
      },
      {
        q: 'How do I install and remove Arakun on Linux?',
        a: `Run the install line from the [download page](/download). It installs for your user under \`~/.local\`. To remove it, delete the files the [install guide](${docs('install')}) lists.`,
      },
    ],
  },
  {
    key: 'claudeWorktrees',
    sections: [
      {
        id: 'what',
        title: 'What a worktree does for Claude Code',
        paragraphs: [
          'A git worktree is another checkout of the same repository, in its own folder and on its own branch. Two sessions in one folder can edit the same files. Two sessions in two worktrees can’t.',
          'In a git repository, a new Arakun session gets its own worktree on a random branch, made when you send the first prompt. Arakun then renames the branch after the task in that prompt. Claude Code, Codex and the other agents all work this way, side by side.',
        ],
        shot: appCrop,
      },
      {
        id: 'create',
        title: 'Start a session in a new worktree',
        list: [
          '**Ctrl+T**, or **New session**: a session in a new worktree.',
          '**Alt+click New session**: pick the branch first.',
          '**Ctrl+Shift+N**: a worktree at once, on a random branch. It fetches first and branches from origin’s default branch, or from the project’s **Base branch** in Settings › Project.',
          '**Ctrl+Alt+N**: New environment with options, to pick the branch and where to start from.',
        ],
        after: [
          'Before a repository’s first commit there is nothing to branch from, so sessions start in the main checkout.',
        ],
      },
      {
        id: 'review',
        title: 'Review the diff and open the pull request',
        steps: [
          {
            title: 'Read each turn',
            body: 'The transcript shows what each turn changed, including changes made by shell commands. The Changes tab lists what is staged and what is not.',
          },
          {
            title: 'Let the check run',
            body: 'Set a project check, such as `npm test`. It runs after each turn that edits files, and a failure goes back to the agent.',
          },
          {
            title: 'Commit',
            body: 'The commit dialog takes the staged changes, and **Write with …** writes the message. You edit it before you commit.',
          },
          {
            title: 'Open the pull request',
            body: 'The pull request chip pushes the branch and opens a dialog with the title, the base branch and the description filled in. It opens as a draft unless you turn that off.',
          },
          {
            title: 'Finish on GitHub',
            body: 'The GitHub tab groups your pull requests by where they stand. Approve, request changes and merge ask a second time, and stop if new commits came after you looked.',
          },
        ],
        shot: diffCrop,
      },
      {
        id: 'conflicts',
        title: 'When branches collide',
        paragraphs: [
          'Each worktree has its own branch, so sessions meet only when you merge. If a pull request conflicts with its base, **Fix conflicts** starts a session that merges the base branch in, settles the conflicts, runs the tests and commits the merge. **Address comments** and **Fix with agent** do the same for review threads and failed checks.',
        ],
      },
      {
        id: 'clean-up',
        title: 'Clean up',
        paragraphs: [
          'When an environment’s pull request is merged, Arakun archives it. In Settings › Branches, **Delete merged branches** is on by default. **Remove old environments** removes a worktree 7, 14 or 30 days after its pull request is merged or closed, and is off by default. An environment with uncommitted files, or with a commit that isn’t in the pull request, stays.',
          'With several sessions running, a card on the Dynamic Island and the Inbox tell you which one finished, failed or needs an answer.',
        ],
      },
    ],
    faq: [
      {
        q: 'Does each Claude Code session get its own worktree?',
        a: 'Yes. In a git repository, Arakun makes a worktree on a new branch when you send a session’s first prompt, then renames the branch after the task.',
      },
      {
        q: 'What is a git worktree?',
        a: 'A git worktree is another checkout of the same repository, in its own folder and on its own branch. Several worktrees share one history, so each agent can work on its own branch without touching the others’ files.',
      },
      {
        q: 'What happens when two agents edit the same file?',
        a: 'They don’t write to the same checkout, because each session has its own worktree and branch. Their changes meet when you merge. If they conflict, **Fix conflicts** starts a session that merges the base branch in and settles them.',
      },
      {
        q: 'How do I keep each agent’s diff separate?',
        a: 'Each session’s worktree is an environment with its own Changes tab, and each turn’s diff shows in the transcript of the session that made it. Your pull requests are grouped by where they stand in the GitHub tab.',
      },
      {
        q: 'Can Claude Code and Codex run side by side in separate worktrees?',
        a: `Yes. Arakun runs Claude Code, Codex and other agents at once, and every session in a repository gets its own worktree, whichever agent it uses. The supported agents are ${agentList}.`,
      },
      {
        q: 'What happens to the worktree after the pull request is merged?',
        a: 'Arakun archives the environment, resolves its open review threads and marks its notifications read. It deletes the local branch while **Delete merged branches** is on, and removes the worktree itself only if you turned on **Remove old environments**.',
      },
    ],
  },
]

/** Plain text of a message with inline markup, for structured data and the Markdown copy's summaries. */
export const plain = (text: string) =>
  text
    .replace(/\[(?<label>[^\]]+)\]\([^)]+\)/gu, '$<label>')
    .replace(/\*\*(?<bold>[^*]+)\*\*/gu, '$<bold>')
    .replace(/`(?<code>[^`]+)`/gu, '$<code>')

export const landingPage = (key: LandingKey) => {
  const found = landingPages.find((page) => page.key === key)
  if (!found) {
    throw new Error(`No landing page for ${key}`)
  }
  return found
}

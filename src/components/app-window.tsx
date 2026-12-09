import type { ReactNode } from 'react'
import { AGENT_LOGOS, ICONS } from './app-icons'
import { RaccoonSvg } from './raccoon-art'

/**
 * The Arakun window as the app draws it (v0.41.0, the "Needs you first" sidebar), at its
 * real size of 1440 by 900 and scaled down as one picture, so every mock on the site
 * looks like the app. The layout, sizes, colors, icons and words come from the app's
 * product shots and its source: change them only to follow the app.
 */

export type AgentId = keyof typeof AGENT_LOGOS

/** idle: a gray dot. work: a blue ring. need: the accent's alert, in Needs you. */
export type SessionStatus = 'idle' | 'work' | 'need'

export interface WindowSession {
  added: number
  /** How long ago it last changed, such as "2m", shown on its card while idle. */
  age: string
  agent: AgentId
  /** The session's branch: "main", or its worktree's. */
  branch: string
  id: string
  removed: number
  status: SessionStatus
  title: string
  /** Finished while you looked elsewhere: its card says "Finished". */
  unread?: boolean
}

export const AGENT_NAMES: Record<AgentId, string> = {
  claude: 'Claude Code',
  codex: 'Codex',
  opencode: 'OpenCode',
}

type IconName = keyof typeof ICONS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const glyph = ICONS[name]
  return (
    <svg
      aria-hidden="true"
      className="aw-i"
      fill="none"
      height={size}
      viewBox={glyph.box}
      width={size}
    >
      {glyph.body}
    </svg>
  )
}

export function AgentLogo({ agent, size = 14 }: { agent: AgentId; size?: number }) {
  const glyph = AGENT_LOGOS[agent]
  return (
    <svg
      aria-hidden="true"
      className="aw-logo"
      data-agent={agent}
      fill="none"
      height={size}
      viewBox={glyph.box}
      width={size}
    >
      {glyph.body}
    </svg>
  )
}

/** The project's 8 by 8 pixel icon, as brave-otter has it in the product shots. */
const PROJECT_ART = [
  [8, 3, 3, 1],
  [7, 4, 1, 2],
  [11, 4, 2, 2],
  [4, 6, 3, 1],
  [8, 6, 3, 3],
  [13, 6, 3, 1],
  [7, 9, 6, 3],
  [4, 12, 3, 1],
  [8, 12, 3, 1],
  [13, 12, 3, 1],
  [5, 13, 9, 2],
] as const

export function ProjectIcon() {
  return (
    <svg aria-hidden="true" className="aw-proj" height="18" viewBox="2 1 16 16" width="18">
      {PROJECT_ART.map(([x, y, w, h]) => (
        <rect height={h} key={`${x}-${y}`} width={w} x={x} y={y} />
      ))}
    </svg>
  )
}

/** The rail's status marks, in a 10 px box so every shape lines up. */
export function StatusMark({ status }: { status: SessionStatus }) {
  if (status === 'need') {
    return (
      <span className="aw-mark" data-status="need">
        <Icon name="mark-alert" size={10} />
      </span>
    )
  }
  return (
    <span className="aw-mark" data-status={status}>
      <i />
    </span>
  )
}

function Changes({ added, removed }: { added: number; removed: number }) {
  return (
    <span className="aw-diff">
      {added ? <span className="aw-add">+{added}</span> : null}
      {removed ? <span className="aw-del">-{removed}</span> : null}
    </span>
  )
}

/**
 * A session in the rail's tree. In Needs you it leaves its project, so it shows the
 * project's icon and how long it has waited instead of a mark.
 */
function SessionRow({
  session,
  open,
  needs = false,
}: {
  needs?: boolean
  open: boolean
  session: WindowSession
}) {
  return (
    <div className="aw-row" data-open={open}>
      {needs ? <ProjectIcon /> : <StatusMark status={session.status} />}
      <span className="aw-row-t">{session.title}</span>
      {needs ? <span className="aw-now">now</span> : null}
      {open ? <Icon name="pin" size={12} /> : null}
    </div>
  )
}

function Sidebar({
  archived,
  project,
  sessions,
  open,
}: {
  archived: number
  open: string
  project: string
  sessions: WindowSession[]
}) {
  const needs = sessions.filter((s) => s.status === 'need')
  const rest = sessions.filter((s) => s.status !== 'need')
  return (
    <aside className="aw-side">
      <div className="aw-mode">
        <span data-on="true">
          <Icon name="folder01" size={14} />
          Work
        </span>
        <span>
          <Icon name="chatting01" size={14} />
          Chats
        </span>
      </div>
      <div className="aw-search">
        <span className="aw-field">
          <Icon name="search01" />
          <span className="aw-grow">Search</span>
          <kbd>Ctrl+K</kbd>
        </span>
        <span className="aw-square">
          <Icon name="inbox" />
          {needs.length ? <b className="aw-badge-n">{needs.length}</b> : null}
        </span>
      </div>
      {needs.length ? (
        <div className="aw-needs">
          <div className="aw-needs-h">
            <span className="aw-grow">Needs you</span>
            <b>{needs.length}</b>
          </div>
          {needs.map((s) => (
            <SessionRow key={s.id} needs open={s.id === open} session={s} />
          ))}
        </div>
      ) : null}
      <div className="aw-projects">
        <span className="aw-grow">Projects</span>
        <span className="aw-recent">Recent</span>
        <Icon name="preference-horizontal" />
        <Icon name="add01" />
      </div>
      <div className="aw-project">
        <Icon name="arrow-down01" size={12} />
        <ProjectIcon />
        <b className="aw-grow">{project}</b>
        <span className="aw-count">{rest.length}</span>
      </div>
      {rest.map((s) => (
        <SessionRow key={s.id} open={s.id === open} session={s} />
      ))}
      {archived ? (
        <div className="aw-archived">
          <Icon name="arrow-down01" size={10} />
          {archived} archived
        </div>
      ) : null}
      <div className="aw-views">
        <span>
          <Icon name="chart-breakout-square" />
          Runs
        </span>
        <span>
          <Icon name="git-branch" />
          Branches
        </span>
        <span>
          <Icon name="github" />
          GitHub
        </span>
        <span>
          <Icon name="more-horizontal" />
          More views
        </span>
        <span className="aw-signin">
          <Icon name="user" />
          Sign in
        </span>
        <span className="aw-usage">
          <Icon name="gauge" />
          Usage
        </span>
        <span>
          <Icon name="settings01" />
          <span className="aw-grow">Settings</span>
          <kbd>Ctrl+,</kbd>
          <Icon name="help-circle" />
        </span>
      </div>
    </aside>
  )
}

/** The right of a session's card: its age, or what it is doing. */
function CardState({ session }: { session: WindowSession }) {
  if (session.status === 'work') {
    return <span data-tone="work">Working...</span>
  }
  if (session.status === 'need') {
    return <span data-tone="need">Need approval</span>
  }
  if (session.unread) {
    return <span data-tone="need">Finished</span>
  }
  return <span>{session.age}</span>
}

function Panel({
  project,
  sessions,
  open,
  files,
}: {
  files: number
  open: string
  project: string
  sessions: WindowSession[]
}) {
  return (
    <aside className="aw-panel">
      <div className="aw-panel-h">
        <b>Workspace</b>
        <Icon name="unfold-more" size={14} />
        <span className="aw-grow" />
        <Icon name="search01" />
        <Icon name="add01" />
      </div>
      <div className="aw-seg">
        <span data-on="true">Sessions</span>
        <span>Explorer</span>
        <span>Changes {files ? <i>{files}</i> : null}</span>
        {/* The open session's own tab: only an icon. */}
        <span className="aw-seg-icon">
          <Icon name="bot" size={14} />
        </span>
      </div>
      <div className="aw-find">
        <Icon name="search01" size={14} />
        <span className="aw-grow">Search sessions...</span>
        <Icon name="download04" size={14} />
        <Icon name="filter" size={14} />
      </div>
      {sessions.map((s) => (
        <div className="aw-card" data-open={s.id === open} key={s.id}>
          <div className="aw-card-top">
            <AgentLogo agent={s.agent} size={12} />
            <span className="aw-grow">{AGENT_NAMES[s.agent]}</span>
            <CardState session={s} />
          </div>
          <b>{s.title}</b>
          <div className="aw-card-bot">
            <Icon name="git-branch" size={12} />
            <span className="aw-grow">
              {project}/{s.branch}
            </span>
            <Changes added={s.added} removed={s.removed} />
          </div>
        </div>
      ))}
    </aside>
  )
}

/** A chat turn's prompt, in its bubble on the right. */
export function Prompt({ children }: { children: ReactNode }) {
  return <p className="aw-prompt">{children}</p>
}

/** The line a settled turn's work folds behind, with what it changed. */
export function WorkedFor({
  agent,
  time,
  files,
  added,
  removed,
  open = false,
}: {
  added: number
  agent: AgentId
  files: number
  /** Unfolded: a chevron instead of the agent, and the work shows below. */
  open?: boolean
  removed: number
  time: string
}) {
  return (
    <div className="aw-worked">
      {open ? <Icon name="arrow-down01" size={14} /> : <AgentLogo agent={agent} />}
      <span className="aw-grow">Worked for {time}</span>
      {files ? (
        <>
          <Icon name="file-diff" size={14} />
          {files} files <Changes added={added} removed={removed} />
        </>
      ) : null}
    </div>
  )
}

/** One tool call in a working turn: "Write src/rateLimit.ts +27", "Ran npm test". */
export function ToolRow({
  verb,
  what,
  file = false,
  added = 0,
  removed = 0,
  pending = false,
}: {
  added?: number
  file?: boolean
  /** Waits for your answer: a dashed circle, and nothing to open yet. */
  pending?: boolean
  removed?: number
  verb: string
  what: string
}) {
  return (
    <div className="aw-tool">
      {pending ? <Icon name="circle-dashed" size={14} /> : null}
      {verb === 'Start' ? <Icon name="play" size={14} /> : null}
      {verb === 'Browse' ? <Icon name="globe" size={14} /> : null}
      <span className="aw-verb">{verb}</span>
      {file ? (
        <code className="aw-chip">
          <Icon name="file01" size={13} />
          {what}
        </code>
      ) : (
        <code>{what}</code>
      )}
      <Changes added={added} removed={removed} />
      <span className="aw-grow" />
      {added || removed ? <Icon name="arrow-right01" size={14} /> : null}
    </div>
  )
}

/**
 * The live line over a working turn: "Claude Code · Working for 6s", or, while it
 * waits on a permission, "Waiting for your approval" in the accent.
 */
export function Beacon({
  agent,
  time,
  waiting = false,
}: {
  agent: AgentId
  time: string
  waiting?: boolean
}) {
  return (
    <div className="aw-beacon" data-waiting={waiting}>
      <i />
      {AGENT_NAMES[agent]}
      <span className="aw-dot">·</span>
      <span className="aw-beacon-s">
        {waiting ? 'Waiting for your approval' : `Working for ${time}`}
      </span>
    </div>
  )
}

export interface WorkStep {
  /** "Read", "Write", "Edit", "Ran", or an arakun command: "Start", "Browse". */
  verb: string
  what: string
}

const EDITS = new Set(['Write', 'Edit'])
const RUNS = new Set(['Ran', 'Start', 'Browse'])

/**
 * The line a turn's work folds into, and its icon, by the app's rules (phase_summary in
 * core/src/agent/view.rs): edits count files, the icon is the kind with the most steps.
 */
export function summarize(steps: WorkStep[], plan: boolean): { icon: IconName; text: string } {
  const edits = new Set(steps.filter((s) => EDITS.has(s.verb)).map((s) => s.what)).size
  const editSteps = steps.filter((s) => EDITS.has(s.verb)).length
  const runs = steps.filter((s) => RUNS.has(s.verb)).length
  const reads = steps.filter((s) => s.verb === 'Read').length
  const plural = (n: number, one: string, many: string) =>
    n === 1 ? one : many.replace('#', String(n))
  const parts: string[] = []
  if (edits) {
    parts.push(plural(edits, 'Edited a file', 'Edited # files'))
  }
  if (reads) {
    parts.push(plural(reads, 'Read a file', 'Read # files'))
  }
  if (runs) {
    parts.push(plural(runs, 'Ran a command', 'Ran # commands'))
  }
  if (plan) {
    parts.push('Updated the plan')
  }
  // Ties go to the kind listed first.
  const kinds: [number, IconName][] = [
    [editSteps, 'pencil-edit01'],
    [runs, 'computer-terminal01'],
    [reads, 'search01'],
  ]
  const [, icon] = kinds.reduce<[number, IconName]>(
    (best, k) => (k[0] > best[0] ? k : best),
    [0, 'ai-idea']
  )
  return { icon, text: parts.join(' · ') || 'Thought' }
}

/** A turn's work as it runs: what it did so far, then each step under a guide line. */
export function WorkGroup({
  steps,
  plan = false,
  children,
}: {
  children: ReactNode
  /** Whether the turn has a plan, which adds "Updated the plan". */
  plan?: boolean
  steps: WorkStep[]
}) {
  const { icon, text } = summarize(steps, plan)
  return (
    <div className="aw-group">
      <div className="aw-group-h">
        <Icon name={icon} size={14} />
        {text}
        <Icon name="arrow-down01" size={12} />
      </div>
      <div className="aw-group-b">{children}</div>
    </div>
  )
}

/** A permission the agent waits for, as the chat asks it. */
export function Permission({ command }: { command: string }) {
  return (
    <div className="aw-perm">
      <div className="aw-perm-h">
        <Icon name="shield-alert" size={14} />
        Allow run {command}?
      </div>
      <code className="aw-perm-c">{command}</code>
      <div className="aw-perm-b">
        <span data-main="true">
          Allow <i>1</i>
        </span>
        <span>
          Always allow <i>2</i>
        </span>
        <span>
          Deny <i>3</i>
        </span>
        <span className="aw-grow" />
        <small>Enter allow · Esc deny</small>
      </div>
    </div>
  )
}

/** The plan card. `done` tasks are struck through, the next one spins. */
export function TasksCard({
  tasks,
  done,
  running = true,
}: {
  done: number
  /** Whether the agent is at work on the next task. */
  running?: boolean
  tasks: string[]
}) {
  return (
    <div className="aw-tasks">
      <div className="aw-tasks-h">
        <Icon name="list-end" />
        <b className="aw-grow">Tasks</b>
        <span className="aw-badge">
          {done}/{tasks.length}
        </span>
      </div>
      <ul>
        {tasks.map((task, i) => {
          let state = 'todo'
          if (i < done) {
            state = 'done'
          } else if (i === done && running) {
            state = 'now'
          }
          return (
            <li data-state={state} key={task}>
              <span className="aw-task-mark">
                {state === 'done' ? <Icon name="mark-check" size={10} /> : null}
                {state === 'now' ? <Icon name="loading03" /> : null}
              </span>
              {task}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The agent's reply, as markdown renders: paragraphs, lists, code. */
export function Reply({ children }: { children: ReactNode }) {
  return <div className="aw-reply">{children}</div>
}

/** A file named in a reply: its chip with the file icon. */
export function FileChip({ children }: { children: ReactNode }) {
  return (
    <code className="aw-chip aw-chip-b">
      <Icon name="file01" size={13} />
      {children}
    </code>
  )
}

/** Under a reply: copy, the time and the tokens. */
export function TurnMeta({ children }: { children: ReactNode }) {
  return (
    <div className="aw-meta">
      <Icon name="copy01" size={14} />
      {children}
    </div>
  )
}

export interface AppWindowProps {
  /** The agent the composer starts the next session with. */
  agent?: AgentId
  /** Archived sessions, counted under the project's list. */
  archived?: number
  /** What the open session's transcript shows, built from Prompt, ToolRow and the rest. */
  children: ReactNode
  /** The changed files, for the Changes tab's count. */
  files: number
  /** The id of the session in the open tab. */
  open: string
  project?: string
  sessions: WindowSession[]
}

export function AppWindow({
  agent = 'claude',
  archived = 0,
  children,
  files,
  open,
  project = 'brave-otter',
  sessions,
}: AppWindowProps) {
  const tab = sessions.find((s) => s.id === open) ?? sessions[0]
  const busy = tab.status !== 'idle'
  return (
    <div aria-hidden="true" className="aw-frame">
      <div className="aw">
        <div className="aw-top">
          <span className="aw-nav">
            <Icon name="arrow-left01" />
            <Icon name="arrow-right01" />
            <Icon name="sidebar-left01" />
            <span data-on="true">
              <Icon name="layout-align-right" />
            </span>
          </span>
          <span className="aw-tab">
            <StatusMark status={tab.status} />
            <ProjectIcon />
            <span className="aw-tab-t">{tab.title}</span>
          </span>
          <span className="aw-grow" />
          <span className="aw-tools">
            <Icon name="add01" />
            <Icon name="ai-idea" />
            <Icon name="layout-two-column" />
          </span>
          <span className="aw-ctl">
            <Icon name="minus-sign" />
            <Icon name="square" size={14} />
            <Icon name="cancel01" />
          </span>
        </div>
        <Sidebar archived={archived} open={open} project={project} sessions={sessions} />
        <main className="aw-chat">
          <div className="aw-scroll">{children}</div>
          <span className="aw-mascot">
            <RaccoonSvg />
          </span>
          <div className="aw-composer">
            <span className="aw-ph">Message {AGENT_NAMES[agent]}</span>
            <div className="aw-composer-bar">
              <span className="aw-btn">
                <Icon name="add01" />
              </span>
              <AgentLogo agent={agent} />
              <span>{AGENT_NAMES[agent]}</span>
              <Icon name="arrow-down01" size={12} />
              <span className="aw-hint">
                <kbd>/</kbd>
                commands
              </span>
              <span className="aw-hint">
                <kbd>@</kbd>
                files
              </span>
              <span className="aw-grow" />
              <span className="aw-cost">67.1k tok · ≈ $0.41</span>
              <span className="aw-cost">24% context</span>
              {busy ? (
                <span className="aw-btn" data-stop="true">
                  <Icon name="square" size={10} />
                </span>
              ) : (
                <span className="aw-btn">
                  <Icon name="arrow-up01" />
                </span>
              )}
            </div>
          </div>
        </main>
        <Panel files={files} open={open} project={project} sessions={sessions} />
        <div className="aw-status">
          <Icon name="git-branch" size={12} />
          <span>{tab.branch}</span>
          <Changes added={tab.added} removed={tab.removed} />
          <code>/tmp/{project}</code>
          <span className="aw-grow" />
          <Icon name="computer-terminal01" size={12} />
          <span>Terminal</span>
        </div>
      </div>
    </div>
  )
}

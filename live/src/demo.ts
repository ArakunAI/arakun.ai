// The Demo Day talk, all of it at demo.arakun.dev: the audience page, the speaker's deck
// and presenter window, the OBS overlay, and the API they share. One Durable Object
// holds the room.
//
// Pages:
//   GET  /                     the audience page (demo/vote.html)
//   GET  /deck                 slides and presenter window (Basic auth, password DEMO_TOKEN)
//   GET  /overlay?key=<key>    the OBS browser source (demo/overlay.html)
// API, under /api:
//   GET  /api/results?since=<id>  votes, agent poll, stage, and reactions newer than <id>
//   POST /api/vote             {voter, option}   only while the stage is "vote"
//   POST /api/agent            {voter, agent}
//   POST /api/react            {voter, kind}     one per voter every 1.5 s
//   POST /api/ask              {voter, text}     five per voter
//   GET  /api/overlay          {on, slide} for the OBS overlay
//   Presenter, with Authorization: Bearer <DEMO_TOKEN>:
//   GET  /api/questions   POST /api/stage {stage}   POST /api/overlay {on?, slide?}   POST /api/reset

import { DurableObject } from 'cloudflare:workers'
import closedHtml from '../demo/closed.html'
import deckHtml from '../demo/deck.html'
import overlayHtml from '../demo/overlay.html'
import voteHtml from '../demo/vote.html'

export interface DemoEnv {
  DEMO: DurableObjectNamespace<DemoDay>
  /** "true" while a talk is on (live/cloudflare.config.ts). */
  DEMO_OPEN?: string
  DEMO_TOKEN?: string
}

// The room's name. After the overlay's fields changed, the 'demo-day' object kept answering
// with its old code while the Worker in front of it was new; a new name starts a fresh
// object on the current code. Change it again only between talks: it starts empty.
const ROOM = 'demo-day-2'

export const STAGES = ['intro', 'vote', 'demo', 'agents', 'thanks'] as const
export type Stage = (typeof STAGES)[number]
const AGENTS = ['claude', 'codex', 'cursor', 'opencode', 'droid', 'other'] as const
const REACTIONS = ['heart', 'raccoon', 'like'] as const

// A shared network (an office, a phone carrier) holds several voters, but more than
// this from one address is someone pressing the button in a loop.
const MAX_VOTERS_PER_IP = 6
// Fast enough to tap along, slow enough that one phone can't flood the stream.
const REACTION_GAP_MS = 700
const MAX_QUESTIONS_PER_VOTER = 5
const MAX_QUESTION = 280
const MAX_BODY = 1024
const VOTER = /^[a-zA-Z0-9-]{8,64}$/u
const BEARER = /^Bearer\s+/iu
const BASIC = /^Basic\s+/iu

const CORS = {
  // The deck also runs as a local file (an Arakun artifact), so any origin may read.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
}

function json(body: unknown, status = 200) {
  return Response.json(body, { headers: { ...CORS, 'Cache-Control': 'no-store' }, status })
}

const bad = (error: string, status = 400) => json({ error }, status)

async function digest(text: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Compare digests, so timing says nothing about the token.
async function sameToken(given: string, expected: string | undefined) {
  if (!(given && expected)) {
    return false
  }
  return (await digest(given)) === (await digest(expected))
}

/**
 * The OBS overlay's key. It is made from DEMO_TOKEN, so it needs no secret of its own,
 * and it only opens the deck's embed view: the token itself never goes in a URL.
 * The presenter window computes the same value to show the overlay's address.
 */
export async function overlayKey(token: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(token),
    { hash: 'SHA-256', name: 'HMAC' },
    false,
    ['sign']
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode('demo-day-overlay'))
  return [...new Uint8Array(mac)]
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text()
  if (text.length > MAX_BODY) {
    return null
  }
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const isVoter = (v: unknown): v is string => typeof v === 'string' && VOTER.test(v)
const ipOf = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'unknown'

async function deckResponse(request: Request, env: DemoEnv, url: URL) {
  if (!env.DEMO_TOKEN) {
    return new Response('DEMO_TOKEN is not set.', { status: 503 })
  }
  const key = url.searchParams.get('key')
  const embed = url.searchParams.has('embed')
  let allowed = false
  if (key && embed) {
    allowed = await sameToken(key, await overlayKey(env.DEMO_TOKEN))
  } else {
    // Basic auth: any user name, the password is DEMO_TOKEN. The browser asks once and
    // sends it again for the presenter window.
    const header = request.headers.get('Authorization') ?? ''
    if (BASIC.test(header)) {
      try {
        const decoded = atob(header.replace(BASIC, ''))
        allowed = await sameToken(decoded.slice(decoded.indexOf(':') + 1), env.DEMO_TOKEN)
      } catch {
        allowed = false
      }
    }
  }
  const headers = {
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
  }
  if (!allowed) {
    return new Response('Password needed.', {
      headers: {
        ...headers,
        'WWW-Authenticate': 'Basic realm="Arakun demo deck", charset="UTF-8"',
      },
      status: 401,
    })
  }
  // Opened with the password, the deck gets the token too, so the presenter window never
  // asks for it a second time. The overlay's embed view, opened with its key, never does.
  const html = embed ? deckHtml : withToken(deckHtml, env.DEMO_TOKEN)
  return new Response(html, {
    headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
  })
}

function withToken(html: string, token: string) {
  // Escape < so no value can close the script tag.
  const value = JSON.stringify(token).replaceAll('<', '\\u003c')
  return html.replace('<script>', `<script>window.__DEMO_TOKEN__ = ${value};</script>\n<script>`)
}

function page(html: string) {
  return new Response(html, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/html; charset=utf-8',
      'Referrer-Policy': 'no-referrer',
    },
  })
}

const API_PREFIX = /^\/api(?=\/|$)/u

type Room = DurableObjectStub<DemoDay>

const PAGES: Record<string, string> = {
  '/': voteHtml,
  '/index.html': voteHtml,
  '/overlay': overlayHtml,
}
const AUDIENCE = new Set(['POST /vote', 'POST /agent', 'POST /react', 'POST /ask'])
const PRESENTER = new Set(['GET /questions', 'POST /stage', 'POST /overlay', 'POST /reset'])

/**
 * Between talks the API refuses, and the talk's pages say there is no demo. Any other
 * path is still a 404, as when the demo is open.
 */
function closedResponse(request: Request, path: string) {
  if (API_PREFIX.test(path) || request.method !== 'GET') {
    return bad('No demo at the moment.', 503)
  }
  const known = path in PAGES || path === '/deck' || path === '/deck/'
  return known ? page(closedHtml) : new Response('Not found.', { status: 404 })
}

/** Routes a request for demo.arakun.dev. `path` is the URL's path on that host. */
export function handleDemo(request: Request, env: DemoEnv, path: string, url: URL) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: CORS, status: 204 })
  }
  // Between talks every page says there is no demo and the API refuses. The room keeps
  // its state, so setting DEMO_OPEN back to "true" brings the talk back as it was.
  if (env.DEMO_OPEN !== 'true') {
    return closedResponse(request, path)
  }
  if (request.method === 'GET' && (path === '/deck' || path === '/deck/')) {
    return deckResponse(request, env, url)
  }
  const html = request.method === 'GET' ? PAGES[path] : undefined
  if (html) {
    return page(html)
  }
  if (!API_PREFIX.test(path)) {
    return new Response('Not found.', { status: 404 })
  }
  const route = `${request.method} ${path.replace(API_PREFIX, '') || '/'}`
  const room = env.DEMO.get(env.DEMO.idFromName(ROOM))
  if (route === 'GET /results') {
    const since = url.searchParams.has('since')
      ? Math.max(0, Number(url.searchParams.get('since')) || 0)
      : -1
    return room.results(since).then(json)
  }
  if (route === 'GET /overlay') {
    return room.overlay().then(json)
  }
  if (route === 'GET /feed') {
    const cursor = (name: string) =>
      url.searchParams.has(name) ? Math.max(0, Number(url.searchParams.get(name)) || 0) : -1
    return room.feed(cursor('r'), cursor('q')).then(json)
  }
  if (AUDIENCE.has(route)) {
    return audience(request, room, route.slice('POST /'.length) as Action)
  }
  if (PRESENTER.has(route)) {
    return presenter(request, env, room, route)
  }
  return bad('Not found.', 404)
}

async function audience(request: Request, room: Room, action: Action) {
  const body = await readBody(request)
  if (!(body && isVoter(body.voter))) {
    return bad('Send a voter id.')
  }
  const ipHash = await digest(`demo-day:${ipOf(request)}`)
  // RPC results come back wrapped as Disposable, which hides the union; restore it.
  const result = (await room.act(action, body.voter, body, ipHash)) as Result<unknown>
  return result.ok ? json(result.data) : bad(result.error, result.status)
}

async function presenter(request: Request, env: DemoEnv, room: Room, route: string) {
  if (!env.DEMO_TOKEN) {
    return bad('DEMO_TOKEN is not set.', 503)
  }
  const given = request.headers.get('Authorization')?.replace(BEARER, '') ?? ''
  if (!(await sameToken(given, env.DEMO_TOKEN))) {
    return bad('Wrong token.', 401)
  }
  if (route === 'GET /questions') {
    return json({ questions: await room.questions() })
  }
  if (route === 'POST /reset') {
    return json(await room.reset())
  }
  const body = (await readBody(request)) ?? {}
  const result = (
    route === 'POST /stage' ? await room.setStage(body.stage) : await room.setOverlay(body)
  ) as Result<unknown>
  return result.ok ? json(result.data) : bad(result.error, result.status)
}

type Action = 'vote' | 'agent' | 'react' | 'ask'
type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string }

export interface Overlay {
  /** New questions go on the overlay by themselves (GET /feed). */
  autoQuestions: boolean
  on: boolean
  qr: boolean
  question: { id: number; text: string } | null
  slide: number
}

export interface Feed {
  lastQuestion: number
  lastReaction: number
  questions: { id: number; text: string }[]
  reactions: { id: number; kind: string }[]
}

export interface Results {
  agents: Record<string, number>
  agentTotal: number
  counts: Record<number, number>
  lastReaction: number
  leaders: number[]
  reactions: { id: number; kind: string }[]
  round: number
  stage: Stage
  total: number
}

/** The room: SQLite in a Durable Object, so every request sees the same count at once. */
export class DemoDay extends DurableObject<DemoEnv> {
  private readonly sql: SqlStorage

  constructor(ctx: DurableObjectState, env: DemoEnv) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS votes (voter TEXT PRIMARY KEY, option INTEGER NOT NULL, ip_hash TEXT NOT NULL, updated_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS votes_ip ON votes (ip_hash);
      CREATE TABLE IF NOT EXISTS agent_votes (voter TEXT PRIMARY KEY, agent TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reactions (id INTEGER PRIMARY KEY AUTOINCREMENT, voter TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY AUTOINCREMENT, voter TEXT NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
      INSERT OR IGNORE INTO meta (key, value) VALUES ('round', 1), ('stage', 0), ('overlay_on', 0), ('overlay_slide', 0), ('overlay_qr', 0), ('overlay_question', 0), ('overlay_auto_q', 1);
    `)
  }

  private meta(key: string) {
    return (
      this.sql.exec<{ value: number }>('SELECT value FROM meta WHERE key = ?', key).toArray()[0]
        ?.value ?? 0
    )
  }

  private setMeta(key: string, value: number) {
    this.sql.exec(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      key,
      value
    )
  }

  private stage(): Stage {
    return STAGES[this.meta('stage')] ?? 'intro'
  }

  results(since = -1): Results {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
    for (const r of this.sql.exec<{ option: number; n: number }>(
      'SELECT option, COUNT(*) AS n FROM votes GROUP BY option'
    )) {
      counts[r.option] = r.n
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0)
    const top = Math.max(...Object.values(counts))
    const leaders = [1, 2, 3, 4].filter((k) => total > 0 && counts[k] === top)

    const agents: Record<string, number> = Object.fromEntries(AGENTS.map((a) => [a, 0]))
    for (const r of this.sql.exec<{ agent: string; n: number }>(
      'SELECT agent, COUNT(*) AS n FROM agent_votes GROUP BY agent'
    )) {
      agents[r.agent] = r.n
    }
    const agentTotal = Object.values(agents).reduce((a, b) => a + b, 0)

    // The first poll only learns where the list ends; later ones get what is new.
    const rows =
      since >= 0
        ? this.sql
            .exec<{ id: number; kind: string }>(
              'SELECT id, kind FROM reactions WHERE id > ? ORDER BY id LIMIT 40',
              since
            )
            .toArray()
        : this.sql
            .exec<{ id: number; kind: string }>(
              'SELECT id, kind FROM reactions ORDER BY id DESC LIMIT 1'
            )
            .toArray()
    const lastReaction = rows.length ? (rows.at(-1)?.id ?? 0) : Math.max(since, 0)

    return {
      agentTotal,
      agents,
      counts,
      lastReaction,
      leaders,
      reactions: since >= 0 ? rows : [],
      round: this.meta('round'),
      stage: this.stage(),
      total,
    }
  }

  /**
   * Rows of `table` newer than `since`. With since = -1 (a first poll) it returns none and
   * only says where the list ends, so a new overlay never replays the past.
   */
  private newer<T extends { id: number }>(
    table: 'reactions' | 'questions',
    cols: string,
    since: number
  ) {
    if (since < 0) {
      const { id } = this.sql
        .exec<{ id: number | null }>(`SELECT MAX(id) AS id FROM ${table}`)
        .one()
      return { last: id ?? 0, rows: [] as T[] }
    }
    const rows = this.sql
      .exec<T>(`SELECT ${cols} FROM ${table} WHERE id > ? ORDER BY id LIMIT 40`, since)
      .toArray()
    return { last: rows.at(-1)?.id ?? since, rows }
  }

  /** What the OBS overlay draws as it comes in: reactions, and questions while auto is on. */
  feed(reactionSince: number, questionSince: number): Feed {
    const r = this.newer<{ id: number; kind: string }>('reactions', 'id, kind', reactionSince)
    const q = this.newer<{ id: number; text: string }>('questions', 'id, text', questionSince)
    const auto = this.meta('overlay_auto_q') === 1
    return {
      lastQuestion: q.last,
      lastReaction: r.last,
      // With auto off the cursor still moves, so turning it on shows only what comes next.
      questions: auto ? q.rows : [],
      reactions: r.rows,
    }
  }

  private hasVoted(voter: string) {
    return this.sql.exec('SELECT 1 FROM votes WHERE voter = ?', voter).toArray().length > 0
  }

  act(
    action: Action,
    voter: string,
    body: Record<string, unknown>,
    ipHash: string
  ): Result<unknown> {
    // The agent poll, reactions and questions are open to everyone on the page, even
    // someone who joined after the vote closed. Each has its own per-voter limit.
    switch (action) {
      case 'vote':
        return this.vote(voter, Number(body.option), ipHash)
      case 'agent':
        return this.agent(voter, body.agent)
      case 'react':
        return this.react(voter, body.kind)
      default:
        return this.ask(voter, body.text)
    }
  }

  private vote(voter: string, option: number, ipHash: string): Result<unknown> {
    if (![1, 2, 3, 4].includes(option)) {
      return { error: 'Send an option from 1 to 4.', ok: false, status: 400 }
    }
    if (this.stage() !== 'vote') {
      return { error: 'Voting is closed.', ok: false, status: 409 }
    }
    if (!this.hasVoted(voter)) {
      const { n } = this.sql
        .exec<{ n: number }>('SELECT COUNT(*) AS n FROM votes WHERE ip_hash = ?', ipHash)
        .one()
      if (n >= MAX_VOTERS_PER_IP) {
        return { error: 'Too many votes from this network.', ok: false, status: 429 }
      }
    }
    this.sql.exec(
      `INSERT INTO votes (voter, option, ip_hash, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (voter) DO UPDATE SET option = excluded.option, updated_at = excluded.updated_at`,
      voter,
      option,
      ipHash,
      Date.now()
    )
    return { data: this.results(), ok: true }
  }

  private agent(voter: string, agent: unknown): Result<unknown> {
    if (!AGENTS.includes(agent as (typeof AGENTS)[number])) {
      return { error: `Send one of: ${AGENTS.join(', ')}.`, ok: false, status: 400 }
    }
    this.sql.exec(
      'INSERT INTO agent_votes (voter, agent) VALUES (?, ?) ON CONFLICT (voter) DO UPDATE SET agent = excluded.agent',
      voter,
      agent as string
    )
    return { data: this.results(), ok: true }
  }

  private react(voter: string, kind: unknown): Result<unknown> {
    if (!REACTIONS.includes(kind as (typeof REACTIONS)[number])) {
      return { error: `Send one of: ${REACTIONS.join(', ')}.`, ok: false, status: 400 }
    }
    const now = Date.now()
    const { t } = this.sql
      .exec<{ t: number | null }>(
        'SELECT MAX(created_at) AS t FROM reactions WHERE voter = ?',
        voter
      )
      .one()
    if (t && now - t < REACTION_GAP_MS) {
      return { error: 'Easy. One every second or two.', ok: false, status: 429 }
    }
    this.sql.exec(
      'INSERT INTO reactions (voter, kind, created_at) VALUES (?, ?, ?)',
      voter,
      kind as string,
      now
    )
    return { data: { ok: true }, ok: true }
  }

  private ask(voter: string, raw: unknown): Result<unknown> {
    const text = typeof raw === 'string' ? raw.trim().replace(/\s+/gu, ' ') : ''
    if (text.length < 2 || text.length > MAX_QUESTION) {
      return {
        error: `Write a question of up to ${MAX_QUESTION} characters.`,
        ok: false,
        status: 400,
      }
    }
    const { n } = this.sql
      .exec<{ n: number }>('SELECT COUNT(*) AS n FROM questions WHERE voter = ?', voter)
      .one()
    if (n >= MAX_QUESTIONS_PER_VOTER) {
      return {
        error: `That’s ${MAX_QUESTIONS_PER_VOTER} questions. Ask the rest in the chat.`,
        ok: false,
        status: 429,
      }
    }
    this.sql.exec(
      'INSERT INTO questions (voter, text, created_at) VALUES (?, ?, ?)',
      voter,
      text,
      Date.now()
    )
    return { data: { ok: true }, ok: true }
  }

  questions() {
    return this.sql
      .exec<{ id: number; text: string; created_at: number }>(
        'SELECT id, text, created_at FROM questions ORDER BY id DESC LIMIT 50'
      )
      .toArray()
  }

  setStage(stage: unknown): Result<Results> {
    const i = STAGES.indexOf(stage as Stage)
    if (i < 0) {
      return { error: `Send a stage: ${STAGES.join(', ')}.`, ok: false, status: 400 }
    }
    this.setMeta('stage', i)
    return { data: this.results(), ok: true }
  }

  /**
   * What the OBS overlay draws: the slide (when on), the QR card, and the one question
   * the presenter chose to show. Questions reach the stream only through this choice.
   */
  overlay(): Overlay {
    const id = this.meta('overlay_question')
    const question = id
      ? (this.sql
          .exec<{ id: number; text: string }>('SELECT id, text FROM questions WHERE id = ?', id)
          .toArray()[0] ?? null)
      : null
    return {
      autoQuestions: this.meta('overlay_auto_q') === 1,
      on: this.meta('overlay_on') === 1,
      qr: this.meta('overlay_qr') === 1,
      question,
      slide: this.meta('overlay_slide'),
    }
  }

  setOverlay(body: Record<string, unknown>): Result<Overlay> {
    const { autoQuestions, on, qr, question, slide } = body
    const slideOk = Number.isInteger(slide) && (slide as number) >= 0 && (slide as number) < 100
    // A question id to show, or 0 or null to hide the card.
    const questionOk =
      question === null || (Number.isInteger(question) && (question as number) >= 0)
    const flags = [on, qr, autoQuestions].some((v) => typeof v === 'boolean')
    if (!(flags || slideOk || questionOk)) {
      return {
        error:
          'Send on, qr or autoQuestions (true or false), slide (a number) or question (an id, or null).',
        ok: false,
        status: 400,
      }
    }
    if (typeof on === 'boolean') {
      this.setMeta('overlay_on', on ? 1 : 0)
    }
    if (typeof autoQuestions === 'boolean') {
      this.setMeta('overlay_auto_q', autoQuestions ? 1 : 0)
    }
    if (typeof qr === 'boolean') {
      this.setMeta('overlay_qr', qr ? 1 : 0)
    }
    if (slideOk) {
      this.setMeta('overlay_slide', slide as number)
    }
    if (questionOk) {
      this.setMeta('overlay_question', (question as number | null) ?? 0)
    }
    return { data: this.overlay(), ok: true }
  }

  /** A new round: no votes, answers, reactions or questions, and the page back on intro. */
  reset() {
    this.sql.exec(`
      DELETE FROM votes; DELETE FROM agent_votes; DELETE FROM reactions; DELETE FROM questions;
      UPDATE meta SET value = value + 1 WHERE key = 'round';
      UPDATE meta SET value = 0 WHERE key = 'stage';
      UPDATE meta SET value = 0 WHERE key = 'overlay_question';
    `)
    return this.results()
  }
}

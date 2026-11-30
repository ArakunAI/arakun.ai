// The live poll & idea board behind arakun.dev/vote: one Durable Object holds the room,
// every open page keeps a WebSocket to it, and every change goes out to all of them.
//
// Paths work with or without the /live prefix:
//   GET  /ws?voter=<id>      WebSocket; state on connect and on every change
//   GET  /state?voter=<id>   state as JSON
//   POST /propose            {text, handle?, voter}
//   POST /upvote             {ideaId, voter}
//   POST /vote               {option, voter} (legacy)
//   POST /admin/open         Authorization: Bearer <ADMIN_TOKEN>
//   POST /admin/close
//   POST /admin/reset
//   POST /admin/publish      {elapsedSec, costUsd?, critical?, canvasUrl?, sites:[...]}
//   POST /admin/delete       {ideaId}
//   /demo/*                  the Demo Day talk's room (src/demo.ts)

import { DurableObject } from 'cloudflare:workers'
import type { DemoEnv } from './demo.ts'
import { handleDemo } from './demo.ts'
import type { BuiltSummary, Idea, Option, PollState, Status } from './protocol.ts'
import {
  isIdeaId,
  isOption,
  isVoter,
  MAX_IDEAS_PER_VOTER,
  MAX_UPVOTES_PER_VOTER,
  OPTIONS,
  sanitizeHandle,
  sanitizeIdea,
  winnerOf,
} from './protocol.ts'

interface LiveEnv extends DemoEnv {
  ADMIN_TOKEN?: string
  POLL: DurableObjectNamespace<Poll>
}

// Durable Object classes must be exported from the Worker's main module.
export { DemoDay } from './demo.ts'

const DEMO_PREFIX = /^\/demo(?=\/|$)/u
const DEMO_HOST = 'demo.arakun.dev'

/** The path in the Demo Day room, or null. demo.arakun.dev is the talk's own host;
 *  arakun.dev/live/demo/* reaches the same room. */
function demoPathOf(url: URL, path: string) {
  if (url.hostname === DEMO_HOST) {
    return url.pathname
  }
  return DEMO_PREFIX.test(path) ? path.replace(DEMO_PREFIX, '') || '/' : null
}

const POLL_NAME = 'demo-day'
const MAX_MESSAGE_BYTES = 1024
const MAX_ADMIN_BYTES = 8192
const IP_WINDOW_MS = 10_000
const IP_MAX_MESSAGES = 160
const SOCKET_WINDOW_MS = 10_000
const SOCKET_MAX_MESSAGES = 25
const IP_MAX_VOTERS = 400
const MAX_VOTERS = 5000
const MAX_IDEAS = 60

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
}

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { ...CORS, 'Cache-Control': 'no-store' },
  })
}

const LIVE_PREFIX = /^\/live(?=\/|$)/u
const ADMIN_PATH = /^\/admin\/(?<action>open|close|reset|publish|delete)$/u
const BEARER = /^Bearer\s+/iu

type AdminAction = 'open' | 'close' | 'reset' | 'publish' | 'delete'

async function sameToken(given: string, expected: string) {
  const encoder = new TextEncoder()
  const [a, b] = await Promise.all(
    [given, expected].map(async (text) =>
      new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))).toString()
    )
  )
  return a === b
}

type PollStub = DurableObjectStub<Poll>

async function handleVote(request: Request, poll: PollStub) {
  const body = await readSmallJson(request, MAX_MESSAGE_BYTES)
  if (!(body && isOption(body.option) && isVoter(body.voter))) {
    return json({ error: 'bad vote' }, 400)
  }
  const result = await poll.vote(body.option, body.voter, clientIp(request))
  return result.ok ? json(result.state) : json({ error: result.error }, result.status)
}

async function handlePropose(request: Request, poll: PollStub) {
  const body = await readSmallJson(request, MAX_MESSAGE_BYTES)
  if (!(body && isVoter(body.voter))) {
    return json({ error: 'bad proposal' }, 400)
  }
  const result = await poll.propose(body.text, body.handle, body.voter, clientIp(request))
  return result.ok ? json(result.state) : json({ error: result.error }, result.status)
}

async function handleUpvote(request: Request, poll: PollStub) {
  const body = await readSmallJson(request, MAX_MESSAGE_BYTES)
  if (!(body && isIdeaId(body.ideaId) && isVoter(body.voter))) {
    return json({ error: 'bad upvote' }, 400)
  }
  const result = await poll.upvote(body.ideaId, body.voter, clientIp(request))
  return result.ok ? json(result.state) : json({ error: result.error }, result.status)
}

async function handleAdmin(request: Request, env: LiveEnv, poll: PollStub, action: AdminAction) {
  if (!env.ADMIN_TOKEN) {
    return json({ error: 'ADMIN_TOKEN is not set' }, 503)
  }
  const given = request.headers.get('Authorization')?.replace(BEARER, '') ?? ''
  if (!(await sameToken(given, env.ADMIN_TOKEN))) {
    return json({ error: 'wrong token' }, 401)
  }
  if (action === 'publish') {
    const body = await readSmallJson(request, MAX_ADMIN_BYTES)
    if (!body || typeof body.elapsedSec !== 'number' || !Array.isArray(body.sites)) {
      return json({ error: 'bad publish payload' }, 400)
    }
    return json(await poll.publish(body as unknown as BuiltSummary))
  }
  if (action === 'delete') {
    const body = await readSmallJson(request, MAX_MESSAGE_BYTES)
    if (!(body && isIdeaId(body.ideaId))) {
      return json({ error: 'bad ideaId' }, 400)
    }
    return json(await poll.deleteIdea(body.ideaId))
  }
  return json(await poll.admin(action))
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname.replace(LIVE_PREFIX, '') || '/'
    const demoPath = demoPathOf(url, path)
    if (demoPath !== null) {
      // The talk lives a few hours; keep its host, pages and API out of search results.
      // A header, not robots.txt, so crawlers still fetch the page and see it.
      const demo = await handleDemo(request, env, demoPath, url)
      const response = new Response(demo.body, demo)
      response.headers.set('X-Robots-Tag', 'noindex, nofollow')
      return response
    }
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS })
    }
    const poll = env.POLL.get(env.POLL.idFromName(POLL_NAME))
    const admin = path.match(ADMIN_PATH)?.groups?.action as AdminAction | undefined

    if (path === '/ws') {
      return request.headers.get('Upgrade') === 'websocket'
        ? poll.fetch(request)
        : json({ error: 'expected a WebSocket' }, 426)
    }
    if (path === '/state' && request.method === 'GET') {
      const voter = url.searchParams.get('voter')
      return json(await poll.state(isVoter(voter) ? voter : null))
    }
    if (path === '/propose' && request.method === 'POST') {
      return handlePropose(request, poll)
    }
    if (path === '/upvote' && request.method === 'POST') {
      return handleUpvote(request, poll)
    }
    if (path === '/vote' && request.method === 'POST') {
      return handleVote(request, poll)
    }
    if (admin && request.method === 'POST') {
      return handleAdmin(request, env, poll, admin)
    }
    if (path === '/') {
      return json({
        ok: true,
        endpoints: [
          '/ws',
          '/state',
          '/propose',
          '/upvote',
          '/vote',
          '/admin/open|close|reset|publish|delete',
        ],
      })
    }
    return json({ error: 'not found' }, 404)
  },
} satisfies ExportedHandler<LiveEnv>

function clientIp(request: Request) {
  return request.headers.get('CF-Connecting-IP') ?? 'unknown'
}

async function readSmallJson(
  request: Request,
  limit: number
): Promise<Record<string, unknown> | null> {
  const text = await request.text()
  if (text.length > limit) {
    return null
  }
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

interface Attachment {
  ip: string
  voter: string | null
}

interface RateWindow {
  count: number
  start: number
}

interface StoredIdea {
  createdAt: number
  handle: string
  id: string
  owner: string
  text: string
}

type OpResult = { ok: true; state: PollState } | { ok: false; status: number; error: string }

export class Poll extends DurableObject<LiveEnv> {
  private status: Status = 'waiting'
  private winner: Option | null = null
  private round = 0
  private built: BuiltSummary | null = null
  private readonly votes = new Map<string, Option>()
  private readonly ideas = new Map<string, StoredIdea>()
  private readonly upvotes = new Map<string, Set<string>>()
  private readonly votersByIp = new Map<string, number>()
  private readonly ipWindows = new Map<string, RateWindow>()
  private readonly socketWindows = new WeakMap<WebSocket, RateWindow>()

  constructor(ctx: DurableObjectState, env: LiveEnv) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"type":"ping"}', '{"type":"pong"}')
    )
    ctx.blockConcurrencyWhile(async () => {
      const meta = await ctx.storage.get<{
        status: Status
        winner: Option | null
        round: number
        built?: BuiltSummary | null
      }>('meta')
      if (meta) {
        this.status = meta.status
        this.winner = meta.winner
        this.round = meta.round
        this.built = meta.built ?? null
      }
      const storedVotes = await ctx.storage.list<Option>({ prefix: 'v:' })
      for (const [key, option] of storedVotes) {
        this.votes.set(key.slice(2), option)
      }
      const storedIdeas = await ctx.storage.list<StoredIdea>({ prefix: 'i:' })
      for (const [key, idea] of storedIdeas) {
        this.ideas.set(key.slice(2), idea)
      }
      const storedUpvotes = await ctx.storage.list<string[]>({ prefix: 'u:' })
      for (const [key, list] of storedUpvotes) {
        this.upvotes.set(key.slice(2), new Set(list))
      }
    })
  }

  override fetch(request: Request): Response {
    const voter = new URL(request.url).searchParams.get('voter')
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket]
    this.ctx.acceptWebSocket(server)
    const attachment: Attachment = { voter: isVoter(voter) ? voter : null, ip: clientIp(request) }
    server.serializeAttachment(attachment)
    server.send(JSON.stringify(this.snapshot(attachment.voter)))
    return new Response(null, { status: 101, webSocket: client })
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    const size = typeof message === 'string' ? message.length : message.byteLength
    if (size > MAX_MESSAGE_BYTES) {
      ws.close(1009, 'message too large')
      return
    }
    const attachment = ws.deserializeAttachment() as Attachment
    if (!allow(this.socketWindowFor(ws), SOCKET_WINDOW_MS, SOCKET_MAX_MESSAGES)) {
      ws.send(JSON.stringify({ type: 'error', error: 'slow down' }))
      return
    }
    let data: {
      type?: unknown
      option?: unknown
      voter?: unknown
      text?: unknown
      handle?: unknown
      ideaId?: unknown
    }
    try {
      data = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message))
    } catch {
      ws.send(JSON.stringify({ type: 'error', error: 'bad message' }))
      return
    }
    if (data.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }))
      return
    }
    if (!isVoter(data.voter)) {
      ws.send(JSON.stringify({ type: 'error', error: 'bad voter' }))
      return
    }
    if (attachment.voter !== data.voter) {
      attachment.voter = data.voter
      ws.serializeAttachment(attachment)
    }

    let result: OpResult
    if (data.type === 'propose') {
      result = await this.propose(data.text, data.handle, data.voter, attachment.ip)
    } else if (data.type === 'upvote' && isIdeaId(data.ideaId)) {
      result = await this.upvote(data.ideaId, data.voter, attachment.ip)
    } else if (data.type === 'vote' && isOption(data.option)) {
      result = await this.vote(data.option, data.voter, attachment.ip)
    } else {
      ws.send(JSON.stringify({ type: 'error', error: 'bad message' }))
      return
    }
    if (!result.ok) {
      ws.send(JSON.stringify({ type: 'error', error: result.error }))
    }
  }

  state(voter: string | null): PollState {
    return this.snapshot(voter)
  }

  async propose(
    rawText: unknown,
    rawHandle: unknown,
    voter: string,
    ip: string
  ): Promise<OpResult> {
    if (!allow(this.ipWindowFor(ip), IP_WINDOW_MS, IP_MAX_MESSAGES)) {
      return { ok: false, status: 429, error: 'slow down' }
    }
    if (this.status !== 'open') {
      return { ok: false, status: 409, error: 'Proposals are closed.' }
    }
    const clean = sanitizeIdea(rawText)
    if (!clean.ok) {
      return { ok: false, status: 400, error: clean.error }
    }
    if (this.ideas.size >= MAX_IDEAS) {
      return { ok: false, status: 429, error: 'Board is full — upvote your favorites.' }
    }
    const mineCount = [...this.ideas.values()].filter((item) => item.owner === voter).length
    if (mineCount >= MAX_IDEAS_PER_VOTER) {
      return {
        ok: false,
        status: 429,
        error: `Max ${MAX_IDEAS_PER_VOTER} proposals per person — upvote others below.`,
      }
    }
    const dup = [...this.ideas.values()].find(
      (item) => item.text.toLowerCase() === clean.text.toLowerCase()
    )
    if (dup) {
      return this.upvote(dup.id, voter, ip)
    }

    const id = crypto.randomUUID().replaceAll('-', '').slice(0, 10)
    const idea: StoredIdea = {
      id,
      text: clean.text,
      handle: sanitizeHandle(rawHandle),
      owner: voter,
      createdAt: Date.now(),
    }
    this.ideas.set(id, idea)
    await this.ctx.storage.put(`i:${id}`, idea)

    const set = this.upvotes.get(voter) ?? new Set<string>()
    if (set.size < MAX_UPVOTES_PER_VOTER) {
      set.add(id)
      this.upvotes.set(voter, set)
      await this.ctx.storage.put(`u:${voter}`, [...set])
    }
    this.broadcast()
    return { ok: true, state: this.snapshot(voter) }
  }

  async upvote(ideaId: string, voter: string, ip: string): Promise<OpResult> {
    if (!allow(this.ipWindowFor(ip), IP_WINDOW_MS, IP_MAX_MESSAGES)) {
      return { ok: false, status: 429, error: 'slow down' }
    }
    if (this.status !== 'open') {
      return { ok: false, status: 409, error: 'Voting is closed.' }
    }
    if (!this.ideas.has(ideaId)) {
      return { ok: false, status: 404, error: 'Idea not found.' }
    }
    const set = this.upvotes.get(voter) ?? new Set<string>()
    if (set.has(ideaId)) {
      set.delete(ideaId)
    } else {
      if (set.size >= MAX_UPVOTES_PER_VOTER) {
        return {
          ok: false,
          status: 409,
          error: `Up to ${MAX_UPVOTES_PER_VOTER} upvotes — tap an active one to swap.`,
        }
      }
      set.add(ideaId)
    }
    this.upvotes.set(voter, set)
    await this.ctx.storage.put(`u:${voter}`, [...set])
    this.broadcast()
    return { ok: true, state: this.snapshot(voter) }
  }

  async vote(option: Option, voter: string, ip: string): Promise<OpResult> {
    if (!allow(this.ipWindowFor(ip), IP_WINDOW_MS, IP_MAX_MESSAGES)) {
      return { ok: false, status: 429, error: 'slow down' }
    }
    if (this.status !== 'open') {
      return { ok: false, status: 409, error: 'the poll is not open' }
    }
    const previous = this.votes.get(voter)
    if (previous === option) {
      return { ok: true, state: this.snapshot(voter) }
    }
    if (previous === undefined) {
      const fromIp = this.votersByIp.get(ip) ?? 0
      if (this.votes.size >= MAX_VOTERS || fromIp >= IP_MAX_VOTERS) {
        return { ok: false, status: 429, error: 'too many voters' }
      }
      this.votersByIp.set(ip, fromIp + 1)
    }
    this.votes.set(voter, option)
    await this.ctx.storage.put(`v:${voter}`, option)
    this.broadcast()
    return { ok: true, state: this.snapshot(voter) }
  }

  async admin(action: 'open' | 'close' | 'reset'): Promise<PollState> {
    if (action === 'open') {
      this.status = 'open'
      this.winner = null
      this.built = null
    } else if (action === 'close') {
      this.status = 'closed'
      this.winner = winnerOf(this.counts())
    } else {
      this.status = 'waiting'
      this.winner = null
      this.built = null
      this.round += 1
      this.votes.clear()
      this.ideas.clear()
      this.upvotes.clear()
      this.votersByIp.clear()
      const keys = [
        ...(await this.ctx.storage.list({ prefix: 'v:' })).keys(),
        ...(await this.ctx.storage.list({ prefix: 'i:' })).keys(),
        ...(await this.ctx.storage.list({ prefix: 'u:' })).keys(),
      ]
      if (keys.length > 0) {
        await this.ctx.storage.delete(keys)
      }
    }
    await this.saveMeta()
    this.broadcast()
    return this.snapshot(null)
  }

  async publish(built: BuiltSummary): Promise<PollState> {
    this.built = built
    this.status = 'closed'
    await this.saveMeta()
    this.broadcast()
    return this.snapshot(null)
  }

  async deleteIdea(ideaId: string): Promise<PollState> {
    if (this.ideas.delete(ideaId)) {
      await this.ctx.storage.delete(`i:${ideaId}`)
      const writes: Promise<void>[] = []
      for (const [voter, set] of this.upvotes) {
        if (set.delete(ideaId)) {
          writes.push(this.ctx.storage.put(`u:${voter}`, [...set]))
        }
      }
      await Promise.all(writes)
      this.broadcast()
    }
    return this.snapshot(null)
  }

  private saveMeta() {
    return this.ctx.storage.put('meta', {
      status: this.status,
      winner: this.winner,
      round: this.round,
      built: this.built,
    })
  }

  private counts() {
    const counts = OPTIONS.map(() => 0)
    for (const option of this.votes.values()) {
      counts[option - 1] += 1
    }
    return counts
  }

  private rankedIdeas(): { ideas: Idea[]; totalUpvotes: number } {
    const tally = new Map<string, number>()
    let totalUpvotes = 0
    for (const set of this.upvotes.values()) {
      for (const id of set) {
        if (this.ideas.has(id)) {
          tally.set(id, (tally.get(id) ?? 0) + 1)
          totalUpvotes += 1
        }
      }
    }
    const ideas: Idea[] = [...this.ideas.values()].map((item) => ({
      id: item.id,
      text: item.text,
      handle: item.handle,
      createdAt: item.createdAt,
      votes: tally.get(item.id) ?? 0,
    }))
    ideas.sort((a, b) => b.votes - a.votes || a.createdAt - b.createdAt)
    return { ideas, totalUpvotes }
  }

  private snapshot(voter: string | null): PollState {
    const counts = this.counts()
    const { ideas, totalUpvotes } = this.rankedIdeas()
    const mySet = voter ? this.upvotes.get(voter) : undefined
    const myUpvotes = mySet ? [...mySet].filter((id) => this.ideas.has(id)) : []
    const myIdeas = voter
      ? [...this.ideas.values()].filter((item) => item.owner === voter).length
      : 0
    return {
      type: 'state',
      status: this.status,
      counts,
      total: this.votes.size,
      winner: this.winner,
      round: this.round,
      online: this.ctx.getWebSockets().length,
      mine: voter ? (this.votes.get(voter) ?? null) : null,
      ideas,
      top3: ideas.slice(0, 3),
      myUpvotes,
      myIdeas,
      totalProposals: ideas.length,
      totalUpvotes,
      built: this.built,
    }
  }

  private broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      const { voter } = ws.deserializeAttachment() as Attachment
      try {
        ws.send(JSON.stringify(this.snapshot(voter)))
      } catch {
        // Socket closing; drops on its own.
      }
    }
  }

  private ipWindowFor(ip: string) {
    let bucket = this.ipWindows.get(ip)
    if (!bucket) {
      bucket = { start: Date.now(), count: 0 }
      this.ipWindows.set(ip, bucket)
    }
    return bucket
  }

  private socketWindowFor(ws: WebSocket) {
    let bucket = this.socketWindows.get(ws)
    if (!bucket) {
      bucket = { start: Date.now(), count: 0 }
      this.socketWindows.set(ws, bucket)
    }
    return bucket
  }
}

function allow(bucket: RateWindow, length: number, max: number) {
  const now = Date.now()
  if (now - bucket.start > length) {
    bucket.start = now
    bucket.count = 0
  }
  bucket.count += 1
  return bucket.count <= max
}

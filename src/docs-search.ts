import { env } from 'cloudflare:workers'
import { docsPages } from '#/docs'
import { docPath } from '#/docs-data'

/**
 * Search and the assistant for the docs, through Mintlify's discovery API
 * (https://www.mintlify.com/docs/guides/custom-frontend). Mintlify still indexes
 * docs/ from the repo, so its answers follow the pages here.
 *
 * The key stays in the Worker: anyone with it could spend our assistant credits. Each
 * visitor is limited per minute (the rate limits in cloudflare.config.ts), and a spending cap
 * in Mintlify's dashboard covers the rest.
 */

const API = 'https://api.mintlify.com/discovery'
const MAX_QUERY = 200
const MAX_QUESTION = 1000
const RESULTS = 8
const LEADING_SLASH = /^\/+/u
const SNIPPET = 160

interface Limiter {
  limit: (options: { key: string }) => Promise<{ success: boolean }>
}
interface DocsSearchEnv {
  DOCS_ASK_LIMIT?: Limiter
  DOCS_SEARCH_LIMIT?: Limiter
  MINTLIFY_ASSISTANT_KEY?: string
  MINTLIFY_DOMAIN?: string
}
const config = env as DocsSearchEnv

/** One search result, pointing at a page here. */
export interface DocsHit {
  hash?: string
  path: string
  snippet: string
  title: string
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })

const tooMany = () => json({ error: 'Too many requests. Wait a minute, then try again.' }, 429)

/** The visitor's IP, which Cloudflare sets. Every request through Cloudflare has one. */
const visitor = (request: Request) => request.headers.get('cf-connecting-ip') ?? 'unknown'

async function allowed(limiter: Limiter | undefined, request: Request) {
  // No binding while developing without one: nothing to limit.
  return limiter ? (await limiter.limit({ key: visitor(request) })).success : true
}

function credentials() {
  const key = config.MINTLIFY_ASSISTANT_KEY
  const domain = config.MINTLIFY_DOMAIN
  return key && domain ? { key, domain } : undefined
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/** Mintlify's path for a result, such as "install#check-your-setup", as a page here. */
function toHit(result: { content?: string; metadata?: Record<string, unknown>; path?: string }) {
  const [slug = '', hash] = (result.path ?? '').replace(LEADING_SLASH, '').split('#')
  const page = docsPages[slug || 'index']
  if (!page) {
    return
  }
  const title = typeof result.metadata?.title === 'string' ? result.metadata.title : page.title
  const text = (result.content ?? '').replace(/\s+/gu, ' ').trim()
  return {
    path: docPath(slug || 'index'),
    hash,
    title,
    snippet: text.length > SNIPPET ? `${text.slice(0, SNIPPET)}…` : text,
  } satisfies DocsHit
}

/** POST /api/docs/search with `{ query }`: the pages that match. */
export async function searchDocs(request: Request) {
  const api = credentials()
  if (!api) {
    return json({ error: 'Search is not set up.' }, 503)
  }
  const { query } = await readJson(request)
  if (typeof query !== 'string' || !query.trim() || query.length > MAX_QUERY) {
    return json({ error: `Send a query of 1 to ${MAX_QUERY} characters.` }, 400)
  }
  if (!(await allowed(config.DOCS_SEARCH_LIMIT, request))) {
    return tooMany()
  }
  const response = await fetch(`${API}/v1/search/${api.domain}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${api.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: query.trim(), pageSize: RESULTS }),
  })
  if (!response.ok) {
    return json({ error: 'Search failed. Try again.' }, 502)
  }
  const results = (await response.json()) as Parameters<typeof toHit>[0][]
  const hits = results.map(toHit).filter((hit) => hit !== undefined)
  return json({ hits })
}

/**
 * POST /api/docs/ask with `{ question, threadId? }`: Mintlify's answer, streamed as
 * server-sent events in the AI SDK's UI message stream. The thread id comes back in the
 * X-Thread-Id header, for a follow-up question.
 */
export async function askDocs(request: Request) {
  const api = credentials()
  if (!api) {
    return json({ error: 'The assistant is not set up.' }, 503)
  }
  const { question, threadId } = await readJson(request)
  if (typeof question !== 'string' || !question.trim() || question.length > MAX_QUESTION) {
    return json({ error: `Ask a question of 1 to ${MAX_QUESTION} characters.` }, 400)
  }
  if (!(await allowed(config.DOCS_ASK_LIMIT, request))) {
    return tooMany()
  }
  const response = await fetch(`${API}/v2/assistant/${api.domain}/message`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${api.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      // No visitor ids: every question is anonymous.
      fp: 'anonymous',
      ...(typeof threadId === 'string' && threadId ? { threadId } : {}),
      messages: [
        { id: crypto.randomUUID(), role: 'user', parts: [{ type: 'text', text: question.trim() }] },
      ],
    }),
  })
  if (!(response.ok && response.body)) {
    const status = response.status === 402 || response.status === 429 ? 503 : 502
    return json({ error: 'The assistant could not answer. Try again later.' }, status)
  }
  const headers = new Headers({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
  })
  const thread = response.headers.get('X-Thread-Id')
  if (thread) {
    headers.set('X-Thread-Id', thread)
  }
  return new Response(response.body, { headers })
}

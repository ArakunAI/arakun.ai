/**
 * The docs' assistant in the browser: it asks /api/docs/ask (src/docs-search.ts) and reads
 * Mintlify's answer as it streams in. The ⌘K dialog in the docs and the support chat both
 * use it. It does not load the docs' page list, so the chat on every page stays small: the
 * caller turns a source's URL into a link.
 */

export interface AnswerSource {
  path: string
  title: string
}

export interface Answer {
  done: boolean
  /** Why there is no full answer: the server's words, or our own when it gave none. */
  error?: string
  question: string
  sources: AnswerSource[]
  text: string
}

/** A source's URL and title from Mintlify, as a link here, or undefined to leave it out. */
export type ToSource = (url: string, title?: string) => AnswerSource | undefined

const SSE_DATA = /^data: ?/u
const EDGE_SLASHES = /^\/+|\/+$/gu
const DOCS_PREFIX = /^docs(?:\/|$)/u
const SITE = 'https://arakun.ai'
const FAILED = 'The assistant stopped. Try again.'
// Mintlify ends an answer with the pages to read next, as `(title)[path]` lines in a
// fenced block. While it streams in, the block may not be closed yet.
const SUGGESTIONS = /\n*```suggestions\n(?<lines>[\s\S]*?)(?:\n```|$)/u
const SUGGESTION = /^\((?<title>[^)]+)\)\[(?<url>[^\]\s]+)\]$/u
const LINK = /\[(?<label>[^\]]+)\]\((?<href>[^)\s]+)\)/gu
const SCHEME = /^[a-z][a-z\d+.-]*:/iu

/**
 * The docs page a source's URL points at, on any of Mintlify's hosts: its slug ("index" for
 * the home page) and its hash. Undefined when the URL cannot be read.
 */
export function sourcePage(url: string): { slug: string; hash: string } | undefined {
  if (!URL.canParse(url, SITE)) {
    return
  }
  const { pathname, hash } = new URL(url, SITE)
  const slug = pathname.replace(EDGE_SLASHES, '').replace(DOCS_PREFIX, '') || 'index'
  return { slug, hash }
}

/**
 * The answer as we show it. Mintlify links its docs pages with paths of its own, such as
 * `/install`: they become pages here. Its suggested pages join the sources.
 */
export function tidyAnswer(answer: Answer, toSource: ToSource): Answer {
  const sources = [...answer.sources]
  const block = SUGGESTIONS.exec(answer.text)
  for (const line of block?.groups?.lines?.split('\n') ?? []) {
    const { title, url } = SUGGESTION.exec(line.trim())?.groups ?? {}
    const source = url ? toSource(url, title) : undefined
    if (source && !sources.some((s) => s.path === source.path)) {
      sources.push(source)
    }
  }
  const text = (block ? answer.text.replace(block[0], '') : answer.text)
    .replace(LINK, (link, label: string, href: string) => {
      if (SCHEME.test(href) || href.startsWith('#') || href.startsWith('//')) {
        return link
      }
      const source = toSource(href)
      return source ? `[${label}](${source.path})` : label
    })
    .trimEnd()
  return { ...answer, text, sources }
}

/** One event of the stream: text arrives in deltas, sources as their own events. */
export function applyEvent(answer: Answer, line: string, toSource: ToSource): Answer {
  const data = line.replace(SSE_DATA, '').trim()
  if (!data || data === '[DONE]') {
    return answer
  }
  try {
    const event = JSON.parse(data) as {
      delta?: string
      errorText?: string
      title?: string
      type?: string
      url?: string
    }
    if (event.type === 'text-delta' && event.delta) {
      return { ...answer, text: answer.text + event.delta }
    }
    if (event.type === 'source-url' && event.url) {
      const source = toSource(event.url, event.title)
      return source && !answer.sources.some((s) => s.path === source.path)
        ? { ...answer, sources: [...answer.sources, source] }
        : answer
    }
    if (event.type === 'error') {
      return { ...answer, error: event.errorText ?? FAILED }
    }
  } catch {
    // A line that isn't JSON carries nothing to show.
  }
  return answer
}

async function errorOf(response: Response) {
  try {
    const body = (await response.json()) as { error?: string }
    return body.error ?? FAILED
  } catch {
    return FAILED
  }
}

/**
 * Asks the assistant and calls `onUpdate` as the answer grows. Resolves with the last
 * answer and the thread to send a follow-up in; an aborted ask resolves with what came.
 */
export async function askAssistant(options: {
  fetcher?: typeof fetch
  onUpdate: (answer: Answer) => void
  question: string
  signal?: AbortSignal
  threadId?: string
  toSource: ToSource
}): Promise<{ answer: Answer; threadId?: string }> {
  const { question, threadId, signal, toSource, onUpdate, fetcher = fetch } = options
  let current: Answer = { question, text: '', sources: [], done: false }
  // The raw text stays in `current`, so a link or block split across chunks still parses.
  const show = (answer: Answer) => tidyAnswer(answer, toSource)
  const finish = (answer: Answer, thread = threadId) => {
    current = { ...answer, done: true }
    onUpdate(show(current))
    return { answer: show(current), threadId: thread }
  }
  onUpdate(show(current))
  try {
    const response = await fetcher('/api/docs/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, threadId }),
      signal,
    })
    if (!(response.ok && response.body)) {
      return finish({ ...current, error: await errorOf(response) })
    }
    const thread = response.headers.get('X-Thread-Id') ?? threadId
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    // biome-ignore lint/performance/noAwaitInLoops: a stream is read one chunk after another.
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      buffer += chunk.value
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        current = applyEvent(current, line, toSource)
      }
      onUpdate(show(current))
    }
    return finish(applyEvent(current, buffer, toSource), thread)
  } catch {
    if (signal?.aborted) {
      return { answer: show(current), threadId }
    }
    return finish({ ...current, error: FAILED })
  }
}

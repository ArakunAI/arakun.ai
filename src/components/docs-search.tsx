import { useNavigate } from '@tanstack/react-router'
import { ChevronRight, CornerDownLeft, FileText, Search, Sparkles } from 'lucide-static'
import { useCallback, useEffect, useRef, useState } from 'react'
import { track } from '#/analytics'
import { docsPages, groupOf } from '#/docs'
import { DOCS_PATH, docPath } from '#/docs-data'
import type { DocsHit } from '#/docs-search'
import { Icon } from './docs-mdx'
import { Markdown } from './Markdown'

const DEBOUNCE_MS = 200
const START_HERE = ['install', 'start-a-session', 'the-arakun-command', 'keyboard-shortcuts']
const SSE_DATA = /^data: ?/u
const EDGE_SLASHES = /^\/+|\/+$/gu
const SITE = 'https://arakun.dev'

type Mode = 'search' | 'ask'
interface Source {
  path: string
  title: string
}
interface Answer {
  done: boolean
  error?: string
  question: string
  sources: Source[]
  text: string
}

/** A source's URL from Mintlify, on any of its hosts, as the page here. */
function sourceOf(url: string, title?: string): Source | undefined {
  if (!URL.canParse(url, SITE)) {
    return
  }
  const { pathname, hash } = new URL(url, SITE)
  const slug = pathname.replace(DOCS_PATH, '').replace(EDGE_SLASHES, '') || 'index'
  const page = docsPages[slug]
  return page ? { path: `${docPath(slug)}${hash}`, title: title || page.title } : undefined
}

async function errorOf(response: Response) {
  try {
    const body = (await response.json()) as { error?: string }
    return body.error ?? 'Something went wrong. Try again.'
  } catch {
    return 'Something went wrong. Try again.'
  }
}

/** Search results for the query, fetched once typing pauses. A newer query cancels the last. */
function useSearch(query: string) {
  const [hits, setHits] = useState<DocsHit[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setHits([])
      setState('idle')
      return
    }
    const controller = new AbortController()
    setState('loading')
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/docs/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q }),
          signal: controller.signal,
        })
        if (!response.ok) {
          setError(await errorOf(response))
          setState('error')
          return
        }
        const found = ((await response.json()) as { hits: DocsHit[] }).hits
        setHits(found)
        setState('done')
        // Counts only, after typing pauses, so one search is one event.
        track(found.length > 0 ? 'docs searched' : 'docs search empty', {
          results: String(found.length),
        })
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? cause.message : 'Search failed.')
          setState('error')
        }
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])
  return { hits, state, error }
}

/** One event of the assistant's stream: text arrives in deltas, sources as their own events. */
function applyEvent(answer: Answer, line: string): Answer {
  const data = line.replace(SSE_DATA, '').trim()
  if (!data || data === '[DONE]') {
    return answer
  }
  try {
    const event = JSON.parse(data) as {
      delta?: string
      title?: string
      type?: string
      url?: string
      errorText?: string
    }
    if (event.type === 'text-delta' && event.delta) {
      return { ...answer, text: answer.text + event.delta }
    }
    if (event.type === 'source-url' && event.url) {
      const source = sourceOf(event.url, event.title)
      return source && !answer.sources.some((s) => s.path === source.path)
        ? { ...answer, sources: [...answer.sources, source] }
        : answer
    }
    if (event.type === 'error') {
      return { ...answer, error: event.errorText ?? 'The assistant stopped. Try again.' }
    }
  } catch {
    // A line that isn't JSON carries nothing to show.
  }
  return answer
}

/** Asks the assistant and streams its answer in. Follow-ups stay in the same thread. */
function useAsk() {
  const [answer, setAnswer] = useState<Answer>()
  const thread = useRef<string | undefined>(undefined)
  const controller = useRef<AbortController | undefined>(undefined)
  const ask = async (question: string) => {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    let current: Answer = { question, text: '', sources: [], done: false }
    track('docs question asked', { follow_up: thread.current ? 'yes' : 'no' })
    setAnswer(current)
    try {
      const response = await fetch('/api/docs/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, threadId: thread.current }),
        signal: abort.signal,
      })
      if (!(response.ok && response.body)) {
        setAnswer({ ...current, done: true, error: await errorOf(response) })
        return
      }
      thread.current = response.headers.get('X-Thread-Id') ?? thread.current
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      // biome-ignore lint/performance/noAwaitInLoops: a stream is read one chunk after another.
      for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        buffer += chunk.value
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          current = applyEvent(current, line)
        }
        setAnswer(current)
      }
      setAnswer({ ...applyEvent(current, buffer), done: true })
    } catch {
      if (!abort.signal.aborted) {
        setAnswer({ ...current, done: true, error: 'The assistant stopped. Try again.' })
      }
    }
  }
  const reset = useCallback(() => {
    controller.current?.abort()
    thread.current = undefined
    setAnswer(undefined)
  }, [])
  return { answer, ask, reset }
}

function Hit({
  icon,
  title,
  context,
  selected,
  onSelect,
  onHover,
}: {
  context: string
  icon: string
  onHover: () => void
  onSelect: () => void
  selected: boolean
  title: string
}) {
  return (
    <button
      aria-selected={selected}
      className="dx-k-hit"
      onClick={onSelect}
      onMouseEnter={onHover}
      role="option"
      type="button"
    >
      <Icon svg={icon} />
      <span className="dx-k-hit-text">
        <span className="dx-k-hit-title">{title}</span>
        {context ? <span className="dx-k-hit-context">{context}</span> : null}
      </span>
    </button>
  )
}

function AnswerView({ answer, onOpen }: { answer?: Answer; onOpen: (path: string) => void }) {
  if (!answer) {
    return (
      <p className="dx-k-empty">
        Ask anything about Arakun. Answers come from these docs, with links to the pages they used.
      </p>
    )
  }
  const waiting = !(answer.text || answer.error)
  return (
    <>
      <p className="dx-k-question">{answer.question}</p>
      {answer.text ? <Markdown source={answer.text} /> : null}
      {waiting ? <p className="dx-k-empty">Reading the docs…</p> : null}
      {answer.error ? <p className="dx-k-empty">{answer.error}</p> : null}
      {answer.done && answer.sources.length > 0 ? (
        <div className="dx-k-sources">
          <p className="mono-label">Sources</p>
          {answer.sources.map((source) => (
            <button
              className="dx-k-source"
              key={source.path}
              onClick={() => onOpen(source.path)}
              type="button"
            >
              <Icon svg={FileText} /> {source.title}
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}

const startHere: DocsHit[] = START_HERE.filter((slug) => docsPages[slug]).map((slug) => ({
  path: docPath(slug),
  title: docsPages[slug]?.title ?? slug,
  snippet: groupOf(slug)?.group ?? '',
}))

function SearchList({
  query,
  search,
  selected,
  onSelect,
  onOpen,
  onAsk,
}: {
  onAsk: () => void
  onOpen: (hit: DocsHit) => void
  onSelect: (index: number) => void
  query: string
  search: ReturnType<typeof useSearch>
  selected: number
}) {
  const typed = query.trim()
  const rows = typed ? search.hits : startHere
  return (
    <div className="dx-k-body" role="listbox">
      {typed ? null : <p className="mono-label dx-k-section">Start here</p>}
      {search.state === 'error' ? <p className="dx-k-empty">{search.error}</p> : null}
      {search.state === 'done' && rows.length === 0 ? (
        <p className="dx-k-empty">Nothing found for “{typed}”.</p>
      ) : null}
      {rows.map((row, index) => (
        <Hit
          context={row.snippet}
          icon={row.hash ? ChevronRight : FileText}
          key={`${row.path}#${row.hash ?? ''}`}
          onHover={() => onSelect(index)}
          onSelect={() => onOpen(row)}
          selected={index === selected}
          title={row.title}
        />
      ))}
      {typed ? (
        <Hit
          context="An answer from the docs, with its sources"
          icon={Sparkles}
          onHover={() => onSelect(rows.length)}
          onSelect={onAsk}
          selected={selected === rows.length}
          title={`Ask “${typed}”`}
        />
      ) : null}
    </div>
  )
}

/** ⌘K on the docs: search the pages, or Tab to ask the assistant. */
export function DocsSearch({ open, onClose }: { onClose: () => void; open: boolean }) {
  const [mode, setModeState] = useState<Mode>('search')
  const [query, setQueryState] = useState('')
  const [selected, setSelected] = useState(0)
  const navigate = useNavigate()
  const search = useSearch(mode === 'search' ? query : '')
  const { answer, ask, reset } = useAsk()
  const dialog = useRef<HTMLDialogElement>(null)

  const setMode = (next: Mode | ((m: Mode) => Mode)) => {
    setModeState(next)
    setSelected(0)
  }
  const setQuery = (next: string) => {
    setQueryState(next)
    setSelected(0)
  }

  useEffect(() => {
    const el = dialog.current
    if (open && el && !el.open) {
      el.showModal()
    } else if (!open && el?.open) {
      el.close()
    }
    if (!open) {
      setQueryState('')
      setModeState('search')
      reset()
    }
  }, [open, reset])

  const typed = query.trim()
  const rows = typed ? search.hits : startHere

  const go = (path: string) => {
    onClose()
    navigate({ href: path })
  }
  const openHit = (hit: DocsHit) => go(hit.hash ? `${hit.path}#${hit.hash}` : hit.path)
  const submitQuestion = () => {
    if (typed) {
      setMode('ask')
      setQuery('')
      ask(typed)
    }
  }
  const onEnter = () => {
    const row = rows[selected]
    if (mode === 'ask' || (typed && selected === rows.length)) {
      submitQuestion()
    } else if (row) {
      openHit(row)
    }
  }
  const last = typed ? rows.length : rows.length - 1
  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'Tab':
        setMode((m) => (m === 'search' ? 'ask' : 'search'))
        break
      case 'ArrowDown':
        setSelected((s) => Math.min(s + 1, last))
        break
      case 'ArrowUp':
        setSelected((s) => Math.max(s - 1, 0))
        break
      case 'Enter':
        onEnter()
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <dialog aria-label="Search the docs" className="dx-k" onClose={onClose} ref={dialog}>
      {open ? (
        <div className="dx-k-panel">
          <div className="dx-k-input">
            <Icon svg={mode === 'ask' ? Sparkles : Search} />
            <input
              aria-label={mode === 'ask' ? 'Ask a question' : 'Search the docs'}
              autoFocus={true}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder={mode === 'ask' ? 'Ask a question about Arakun' : 'Search the docs'}
              value={query}
            />
            <div className="dx-k-modes" role="tablist">
              <button
                aria-selected={mode === 'search'}
                onClick={() => setMode('search')}
                role="tab"
                type="button"
              >
                Search
              </button>
              <button
                aria-selected={mode === 'ask'}
                onClick={() => setMode('ask')}
                role="tab"
                type="button"
              >
                Ask
              </button>
            </div>
          </div>
          {mode === 'search' ? (
            <SearchList
              onAsk={submitQuestion}
              onOpen={openHit}
              onSelect={setSelected}
              query={query}
              search={search}
              selected={selected}
            />
          ) : (
            <div aria-live="polite" className="dx-k-body dx-k-answer">
              <AnswerView answer={answer} onOpen={go} />
            </div>
          )}
          <div className="dx-k-foot mono-label">
            <span>
              <Icon svg={CornerDownLeft} /> {mode === 'ask' ? 'ask' : 'open'}
            </span>
            <span>tab {mode === 'ask' ? 'search' : 'ask'}</span>
            <span>esc close</span>
          </div>
        </div>
      ) : null}
    </dialog>
  )
}

import { Link, useNavigate } from '@tanstack/react-router'
import type { FormEvent, KeyboardEvent, MouseEvent } from 'react'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { track } from '#/analytics'
import { Markdown } from '#/components/Markdown'
import { RaccoonSpot } from '#/components/raccoon-art'
import type { Answer, AnswerSource } from '#/docs-answer'
import { askAssistant, sourcePage } from '#/docs-answer'
import { docPath } from '#/docs-data'
import { isLocalHost } from '#/download-links'
import { useSiteLanguage } from '#/i18n'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { site } from '#/site'
import { intlLocales } from '#/site-language'
import type {
  ChatMessage,
  Contact,
  MessagePage,
  Saved,
  SupportApi,
  TicketStatus,
} from '#/support-chat'
import {
  contactFor,
  linkParts,
  loadSaved,
  localSupportApi,
  merge,
  OPEN_SUPPORT_CHAT,
  RateLimited,
  save,
  supportApi,
  supportConfig,
  supsysApi,
} from '#/support-chat'

// PostHog's widget asks this often: quickly while the chat is open, so answers feel live,
// and slowly while it is closed, only to show that an answer came.
const POLL_OPEN_MS = 5000
const POLL_CLOSED_MS = 15_000
const POLL_MAX_MS = 60_000

const noSubscribe = () => () => undefined

// What /api/docs/ask takes (src/docs-search.ts).
const MAX_QUESTION = 1000

/**
 * A source of an answer as a docs page here. The chat is on every page, so it does not
 * load the docs' page list to check the page exists; the assistant only cites our docs.
 */
function sourceOf(url: string, title?: string): AnswerSource | undefined {
  const page = sourcePage(url)
  return page
    ? { path: docPath(page.slug, page.hash.slice(1)), title: title || page.slug }
    : undefined
}

/** One question to the assistant and its answer. */
interface Turn {
  answer: Answer
  at: string
  id: string
}

/** The chat's API, or null before hydration and when the Worker has no support token. */
function useSupportApi(): SupportApi | null {
  const config = useSyncExternalStore(noSubscribe, supportConfig, () => null)
  return useMemo(() => {
    if (!config) {
      return null
    }
    if (isLocalHost(location.hostname)) {
      return localSupportApi()
    }
    return config.kind === 'supsys' ? supsysApi(config.url) : supportApi(config)
  }, [config])
}

/** Whether this page has the chat: false before hydration and where the Worker has no inbox. */
export function useHasSupportChat(): boolean {
  return useSupportApi() !== null
}

export function SupportChat() {
  const api = useSupportApi()
  if (!api) {
    return null
  }
  return <Chat api={api} />
}

function Chat({ api }: { api: SupportApi }) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const root = useRef<HTMLDivElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const chat = useConversation(api, open)

  const close = useCallback(() => {
    setOpen(false)
    launcher.current?.focus()
  }, [])

  // A button elsewhere on the page opens it (the help center's "Open the chat").
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_SUPPORT_CHAT, onOpen)
    return () => window.removeEventListener(OPEN_SUPPORT_CHAT, onOpen)
  }, [])

  // Escape closes the chat from anywhere in it, as it would a menu.
  useEffect(() => {
    if (!open) {
      return
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && root.current?.contains(document.activeElement)) {
        close()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close])

  return (
    <div className="sc" data-open={open || undefined} ref={root}>
      {open ? <Panel chat={chat} id={panelId} onClose={close} /> : null}
      <button
        aria-controls={open ? panelId : undefined}
        aria-expanded={open}
        className="sc-launch"
        onClick={() => (open ? close() : setOpen(true))}
        ref={launcher}
        type="button"
      >
        {open ? <CloseIcon /> : <RaccoonSpot className="sc-launch-rk" size={26} />}
        <span className="sc-launch-label">{open ? m.chat_close() : m.chat_open()}</span>
        {!open && chat.unread > 0 ? (
          <span className="sc-badge">
            <span aria-hidden="true">{chat.unread}</span>
            <span className="sr-only">
              {chat.unread === 1
                ? m.chat_unread_one({ count: chat.unread })
                : m.chat_unread_other({ count: chat.unread })}
            </span>
          </span>
        ) : null}
      </button>
    </div>
  )
}

type Conversation = ReturnType<typeof useConversation>

/** The conversation: what this browser kept, the messages, and sending a new one. */
function useConversation(api: SupportApi, open: boolean) {
  const [saved, setSaved] = useState<Saved | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<TicketStatus | null>(null)
  const [unread, setUnread] = useState(0)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [byEmail, setByEmail] = useState(false)
  const online = useOnline(api, open)
  const assistant = useAssistant()
  // The assistant answers first; the visitor hands over to a person when they want one.
  const [withPerson, setWithPerson] = useState(false)

  // A conversation from an earlier page or visit carries on, with the person it was with.
  useEffect(() => {
    const kept = loadSaved()
    setSaved(kept)
    setWithPerson(Boolean(kept?.ticket))
  }, [])

  usePolling(api, saved, open, messages.at(-1)?.created_at, (page) => {
    setMessages((list) => merge(list, page.messages))
    setStatus(page.ticket_status)
    setUnread(open ? 0 : page.unread_count)
    setByEmail(Boolean(page.by_email))
  })

  /**
   * Sends a message; false when it did not go, so the composer keeps the text. The first
   * message of a conversation carries the name and email the visitor typed.
   */
  const send = async (text: string, typed: Contact | null): Promise<boolean> => {
    const current: Saved = saved ?? {
      session: crypto.randomUUID(),
      distinctId: crypto.randomUUID(),
      ticket: null,
      name: null,
      email: null,
    }
    const contact = contactFor(saved, typed)
    // The message shows at once, faded, until PostHog has it.
    const pending: ChatMessage = {
      id: `pending-${crypto.randomUUID()}`,
      content: text,
      author_type: 'customer',
      created_at: new Date().toISOString(),
    }
    const without = (list: ChatMessage[]) => list.filter((message) => message.id !== pending.id)
    setMessages((list) => [...list, pending])
    setFailed(false)
    setSending(true)
    try {
      const sent = await api.send({ ...current, ...contact, message: text })
      const next = { ...current, ...contact, ticket: sent.ticket_id }
      save(next)
      setSaved(next)
      setStatus(sent.ticket_status)
      setByEmail(Boolean(sent.by_email))
      setMessages((list) =>
        merge(without(list), [{ ...pending, id: sent.message_id, created_at: sent.created_at }])
      )
      return true
    } catch {
      setMessages(without)
      setFailed(true)
      return false
    } finally {
      setSending(false)
    }
  }

  const startOver = () => {
    if (saved) {
      const next = { ...saved, ticket: null }
      save(next)
      setSaved(next)
    }
    setMessages([])
    setStatus(null)
    setUnread(0)
    setByEmail(false)
    assistant.reset()
    setWithPerson(false)
  }

  const toPerson = () => {
    track('chat handed to a person', { questions: String(assistant.turns.length) })
    setWithPerson(true)
  }

  return {
    messages,
    status,
    unread,
    sending,
    failed,
    byEmail,
    online,
    inbox: api.inbox,
    assistant,
    withPerson,
    toPerson,
    hasTicket: Boolean(saved?.ticket),
    // A conversation needs a name and an email, so we can answer by mail. One that
    // started before we asked for them carries on without.
    asksContact: !(saved?.ticket || (saved?.name && saved.email)),
    send,
    startOver,
  }
}

/** The assistant's side of the chat: the questions, the answers, and asking a new one. */
function useAssistant() {
  const [turns, setTurns] = useState<Turn[]>([])
  const thread = useRef<string | undefined>(undefined)
  const controller = useRef<AbortController | undefined>(undefined)

  useEffect(() => () => controller.current?.abort(), [])

  const ask = async (question: string) => {
    controller.current?.abort()
    const abort = new AbortController()
    controller.current = abort
    const id = crypto.randomUUID()
    const at = new Date().toISOString()
    track('chat question asked', { follow_up: thread.current ? 'yes' : 'no' })
    const result = await askAssistant({
      question,
      threadId: thread.current,
      signal: abort.signal,
      toSource: sourceOf,
      onUpdate: (answer) =>
        setTurns((list) => [...list.filter((turn) => turn.id !== id), { id, at, answer }]),
    })
    // A new conversation replaced this one: its thread is no longer ours.
    if (!abort.signal.aborted) {
      thread.current = result.threadId
    }
  }

  const reset = () => {
    controller.current?.abort()
    thread.current = undefined
    setTurns([])
  }

  const last = turns.at(-1)
  return { turns, ask, reset, answering: Boolean(last && !last.answer.done) }
}

/**
 * Whether a person is online to chat with, asked each time the chat opens. Null while it
 * is not known: before the answer, when the inbox cannot tell, and when the ask failed.
 */
function useOnline(api: SupportApi, open: boolean): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null)
  useEffect(() => {
    if (!(open && api.online)) {
      return
    }
    let live = true
    api.online().then(
      (answer) => live && setOnline(answer),
      () => live && setOnline(null)
    )
    return () => {
      live = false
    }
  }, [api, open])
  return online
}

/** The line under the chat's title: who is there to answer. */
function subtitleOf(online: boolean | null): string {
  if (online === null) {
    return m.chat_subtitle()
  }
  return online ? m.chat_subtitle_online() : m.chat_subtitle_offline()
}

/**
 * Asks the inbox for new answers while a conversation is open. It waits while the tab is
 * hidden, and longer each time PostHog says to slow down. When the chat is open, it marks
 * what came as read.
 */
function usePolling(
  api: SupportApi,
  saved: Saved | null,
  open: boolean,
  newestAt: string | undefined,
  onPage: (page: MessagePage) => void
) {
  // Read by the loop on each tick, so new messages or a new handler don't restart it.
  const latest = useRef({ newestAt, onPage })
  latest.current = { newestAt, onPage }
  const session = saved?.session
  const ticket = saved?.ticket

  useEffect(() => {
    if (!(session && ticket)) {
      return
    }
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let backoff = 0
    const fetchPage = async () => {
      try {
        const page = await api.messages(session, ticket, latest.current.newestAt)
        backoff = 0
        if (live) {
          latest.current.onPage(page)
        }
        if (live && open && page.unread_count > 0) {
          await api.markRead(session, ticket)
        }
      } catch (failure) {
        if (failure instanceof RateLimited) {
          backoff = Math.min(POLL_MAX_MS, Math.max(POLL_OPEN_MS, backoff * 2))
        }
      }
    }
    const tick = async () => {
      if (document.visibilityState === 'visible') {
        await fetchPage()
      }
      if (live) {
        timer = setTimeout(tick, Math.max(backoff, open ? POLL_OPEN_MS : POLL_CLOSED_MS))
      }
    }
    const wake = () => {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer)
        void tick()
      }
    }
    void tick()
    document.addEventListener('visibilitychange', wake)
    return () => {
      live = false
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [api, session, ticket, open])
}

function Panel({ chat, id, onClose }: { chat: Conversation; id: string; onClose: () => void }) {
  const [draft, setDraft] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const composer = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLOListElement>(null)

  useEffect(() => composer.current?.focus(), [])

  // The newest message stays in view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: it scrolls when a message comes.
  useEffect(() => {
    const list = log.current
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [chat.messages, chat.status, chat.byEmail, chat.assistant.turns, chat.withPerson])

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    const text = draft.trim()
    if (!text || chat.sending || chat.assistant.answering) {
      return
    }
    if (!chat.withPerson) {
      setDraft('')
      composer.current?.focus()
      await chat.assistant.ask(text)
      return
    }
    // Enter in the composer skips the browser's own check, so run it here: it shows what
    // is missing from the name and email fields.
    if (!form.current?.reportValidity()) {
      return
    }
    setDraft('')
    const contact = chat.asksContact ? { name: name.trim(), email: email.trim() } : null
    if (!(await chat.send(text, contact))) {
      setDraft(text)
    }
    composer.current?.focus()
  }

  const onComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends and Shift+Enter starts a new line. A key that picks a character in an
    // input method (Japanese, Chinese) is not a send.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit()
    }
  }

  const startOver = () => {
    chat.startOver()
    composer.current?.focus()
  }

  // The last question goes along, ready to send or change.
  const toPerson = () => {
    chat.toPerson()
    const last = chat.assistant.turns.at(-1)?.answer.question
    if (last && !draft.trim()) {
      setDraft(last)
    }
    composer.current?.focus()
  }

  const busy = chat.sending || chat.assistant.answering
  const asked = chat.assistant.turns.length > 0

  return (
    <section aria-label={m.chat_panel_label()} className="sc-panel" id={id}>
      <header className="sc-head">
        <RaccoonSpot className="sc-rk" mood={busy ? 'happy' : 'awake'} size={36} />
        <div className="sc-title">
          <strong>{m.chat_title()}</strong>
          <span>{chat.withPerson ? subtitleOf(chat.online) : m.chat_ai_subtitle()}</span>
        </div>
        {chat.hasTicket || asked ? (
          <button className="sc-icon" onClick={startOver} title={m.chat_new()} type="button">
            <PlusIcon />
            <span className="sr-only">{m.chat_new()}</span>
          </button>
        ) : null}
        <button className="sc-icon" onClick={onClose} title={m.chat_close()} type="button">
          <CloseIcon />
          <span className="sr-only">{m.chat_close_label()}</span>
        </button>
      </header>

      <ol aria-live="polite" className="sc-log" ref={log}>
        <li className="sc-msg" data-from="team">
          <p>{chat.withPerson && !asked ? m.chat_greeting() : m.chat_ai_greeting()}</p>
        </li>
        {chat.assistant.turns.map((turn) => (
          <AssistantTurn key={turn.id} turn={turn} />
        ))}
        {chat.withPerson ? null : (
          <li>
            <button className="sc-handoff" onClick={toPerson} type="button">
              {m.chat_ai_person()}
            </button>
          </li>
        )}
        {chat.withPerson && asked ? <li className="sc-note">{m.chat_ai_handoff()}</li> : null}
        {chat.messages.map((message) => (
          <Bubble key={message.id} message={message} />
        ))}
        {chat.byEmail ? <li className="sc-note">{m.chat_by_email()}</li> : null}
        {chat.status === 'resolved' ? <li className="sc-note">{m.chat_resolved()}</li> : null}
      </ol>

      <form className="sc-form" onSubmit={submit} ref={form}>
        {chat.withPerson && chat.asksContact ? (
          <div className="sc-contact">
            <label className="sc-field">
              <span className="sr-only">{m.chat_name_label()}</span>
              <input
                autoComplete="name"
                maxLength={200}
                onChange={(event) => setName(event.target.value)}
                // Spaces alone are not a name.
                pattern=".*\S.*"
                placeholder={m.chat_name_placeholder()}
                required
                title={m.chat_name_label()}
                value={name}
              />
            </label>
            <label className="sc-field">
              <span className="sr-only">{m.chat_email_label()}</span>
              <input
                autoComplete="email"
                maxLength={320}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={m.chat_email_placeholder()}
                required
                type="email"
                value={email}
              />
            </label>
          </div>
        ) : null}
        <div className="sc-compose">
          <label className="sr-only" htmlFor={`${id}-message`}>
            {m.chat_message_label()}
          </label>
          <textarea
            id={`${id}-message`}
            maxLength={chat.withPerson ? 5000 : MAX_QUESTION}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onComposerKey}
            placeholder={chat.withPerson ? m.chat_message_placeholder() : m.chat_ai_placeholder()}
            ref={composer}
            rows={1}
            value={draft}
          />
          <button className="sc-send" disabled={!draft.trim() || busy} type="submit">
            <SendIcon />
            <span className="sr-only">{m.chat_send()}</span>
          </button>
        </div>
        {chat.failed ? (
          <p className="sc-foot" data-tone="error" role="alert">
            {rich(m.chat_failed({ email: site.supportEmail }), {
              mail: (text) => <a href={`mailto:${site.supportEmail}`}>{text}</a>,
            })}
          </p>
        ) : (
          <p className="sc-foot">
            {rich(footerOf(chat), {
              privacy: (text) => <Link to="/privacy">{text}</Link>,
            })}
          </p>
        )}
      </form>
    </section>
  )
}

function footerOf(chat: Conversation): string {
  if (!chat.withPerson) {
    return m.chat_ai_footer()
  }
  return chat.inbox === 'own' ? m.chat_footer_own() : m.chat_footer()
}

/** A question to the assistant, and its answer as it streams in. */
function AssistantTurn({ turn }: { turn: Turn }) {
  const { answer } = turn
  const locale = intlLocales[useSiteLanguage()]
  const navigate = useNavigate()
  // In the app's router, so the chat and its answers stay open on the next page.
  const open = (event: MouseEvent<HTMLAnchorElement>, path: string) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    event.preventDefault()
    navigate({ href: path })
  }
  return (
    <>
      <li className="sc-msg" data-from="me">
        <p>{answer.question}</p>
        <time dateTime={turn.at}>{timeOf(turn.at, locale)}</time>
      </li>
      <li className="sc-msg" data-from="ai">
        <span className="sc-who">{m.chat_ai_name()}</span>
        <div className="sc-answer">
          {answer.text ? <Markdown onLocalLink={open} source={answer.text} /> : null}
          {answer.text || answer.error ? null : <p>{m.chat_ai_reading()}…</p>}
          {/* The server's reason is in English; the chat says it in the visitor's language. */}
          {answer.error && !answer.text ? <p>{m.chat_ai_failed()}</p> : null}
        </div>
        {answer.done && answer.sources.length > 0 ? (
          <ul aria-label={m.chat_ai_sources()} className="sc-sources">
            {answer.sources.map((source) => (
              <li key={source.path}>
                <a href={source.path} onClick={(event) => open(event, source.path)}>
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </li>
    </>
  )
}

function Bubble({ message }: { message: ChatMessage }) {
  const mine = message.author_type === 'customer'
  const pending = message.id.startsWith('pending-')
  const locale = intlLocales[useSiteLanguage()]
  return (
    <li className="sc-msg" data-from={mine ? 'me' : 'team'} data-pending={pending || undefined}>
      {!mine && message.author_name && <span className="sc-who">{message.author_name}</span>}
      <p>
        {linkParts(message.content).map((part, index) =>
          part.href ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts never move.
            <a href={part.href} key={index} rel="noopener noreferrer" target="_blank">
              {part.text}
            </a>
          ) : (
            part.text
          )
        )}
      </p>
      <time dateTime={message.created_at}>
        {pending ? m.chat_sending() : timeOf(message.created_at, locale)}
      </time>
    </li>
  )
}

function timeOf(iso: string, locale: string): string {
  const date = new Date(iso)
  const today = new Date().toDateString() === date.toDateString()
  return date.toLocaleString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    ...(today ? {} : { month: 'short', day: 'numeric' }),
  })
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 16 16" width="16">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 16 16" width="16">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  )
}

function SendIcon() {
  return (
    <svg aria-hidden="true" fill="none" height="16" viewBox="0 0 16 16" width="16">
      <path
        d="M8 13V3M3.5 7.5L8 3l4.5 4.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  )
}

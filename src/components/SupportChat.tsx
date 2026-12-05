import { Link } from '@tanstack/react-router'
import type { FormEvent, KeyboardEvent } from 'react'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { RaccoonSpot } from '#/components/raccoon-art'
import { isLocalHost } from '#/download-links'
import { useSiteLanguage } from '#/i18n'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { site } from '#/site'
import { intlLocales } from '#/site-language'
import type { ChatMessage, MessagePage, Saved, SupportApi, TicketStatus } from '#/support-chat'
import {
  linkParts,
  loadSaved,
  localSupportApi,
  merge,
  RateLimited,
  save,
  supportApi,
  supportConfig,
} from '#/support-chat'

// PostHog's widget asks this often: quickly while the chat is open, so answers feel live,
// and slowly while it is closed, only to show that an answer came.
const POLL_OPEN_MS = 5000
const POLL_CLOSED_MS = 15_000
const POLL_MAX_MS = 60_000

const noSubscribe = () => () => undefined

/** The chat's API, or null before hydration and when the Worker has no support token. */
function useSupportApi(): SupportApi | null {
  const config = useSyncExternalStore(noSubscribe, supportConfig, () => null)
  return useMemo(() => {
    if (!config) {
      return null
    }
    return isLocalHost(location.hostname) ? localSupportApi() : supportApi(config)
  }, [config])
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

interface Contact {
  email: string | null
  name: string | null
}

/** The conversation: what this browser kept, the messages, and sending a new one. */
function useConversation(api: SupportApi, open: boolean) {
  const [saved, setSaved] = useState<Saved | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<TicketStatus | null>(null)
  const [unread, setUnread] = useState(0)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  // A conversation from an earlier page or visit carries on.
  useEffect(() => setSaved(loadSaved()), [])

  usePolling(api, saved, open, messages.at(-1)?.created_at, (page) => {
    setMessages((list) => merge(list, page.messages))
    setStatus(page.ticket_status)
    setUnread(open ? 0 : page.unread_count)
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
    const contact: Contact = {
      name: current.name ?? typed?.name ?? null,
      email: current.email ?? typed?.email ?? null,
    }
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
  }

  return {
    messages,
    status,
    unread,
    sending,
    failed,
    hasTicket: Boolean(saved?.ticket),
    // A conversation needs a name and an email, so we can answer by mail. One that
    // started before we asked for them carries on without.
    asksContact: !(saved?.ticket || (saved?.name && saved.email)),
    send,
    startOver,
  }
}

/**
 * Asks PostHog for new answers while a conversation is open. It waits while the tab is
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
  }, [chat.messages, chat.status])

  const submit = async (event?: FormEvent) => {
    event?.preventDefault()
    const text = draft.trim()
    if (!text || chat.sending) {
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

  return (
    <section aria-label={m.chat_panel_label()} className="sc-panel" id={id}>
      <header className="sc-head">
        <RaccoonSpot className="sc-rk" mood={chat.sending ? 'happy' : 'awake'} size={36} />
        <div className="sc-title">
          <strong>{m.chat_title()}</strong>
          <span>{m.chat_subtitle()}</span>
        </div>
        {chat.hasTicket ? (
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
          <p>{m.chat_greeting()}</p>
        </li>
        {chat.messages.map((message) => (
          <Bubble key={message.id} message={message} />
        ))}
        {chat.status === 'resolved' ? <li className="sc-note">{m.chat_resolved()}</li> : null}
      </ol>

      <form className="sc-form" onSubmit={submit} ref={form}>
        {chat.asksContact ? (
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
            maxLength={5000}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onComposerKey}
            placeholder={m.chat_message_placeholder()}
            ref={composer}
            rows={1}
            value={draft}
          />
          <button className="sc-send" disabled={!draft.trim() || chat.sending} type="submit">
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
            {rich(m.chat_footer(), {
              privacy: (text) => <Link to="/privacy">{text}</Link>,
            })}
          </p>
        )}
      </form>
    </section>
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

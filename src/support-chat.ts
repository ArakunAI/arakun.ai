/**
 * The chat in the corner of the site talks to one of two inboxes. Our own support system
 * (Supsys, at SUPSYS_URL) when the Worker names it: a live chat with a person while one is
 * online, and a ticket answered by email when nobody is. Otherwise our PostHog Support
 * inbox, through the endpoints PostHog's own support widget uses. We draw the chat
 * ourselves (see components/SupportChat.tsx), so posthog-js is not needed: the chat works
 * without the cookie banner, and sends nothing until the visitor writes.
 */

export interface PostHogSupportConfig {
  /** PostHog's API host, our proxy on events.arakun.dev. */
  host: string
  kind: 'posthog'
  /** The public support token, as PostHog's widget sends it from every browser. */
  token: string
}

export interface SupsysSupportConfig {
  kind: 'supsys'
  /** Our support system's origin, whose /api/chat endpoints take this site's posts. */
  url: string
}

export type SupportConfig = PostHogSupportConfig | SupsysSupportConfig

/** The event that opens the chat from anywhere on the page, as the help center's button does. */
export const OPEN_SUPPORT_CHAT = 'arakun:support-chat'

let current: SupportConfig | null = null

/** Called once in the browser, from the router's hydrate. */
export function setSupportConfig(config: SupportConfig | null) {
  current = config
}

/** The chat's settings in the browser; null before hydration and when the chat is off. */
export function supportConfig(): SupportConfig | null {
  return current
}

export type Author = 'customer' | 'AI' | 'human'

export interface ChatMessage {
  author_name?: string
  author_type: Author
  content: string
  created_at: string
  id: string
  is_private?: boolean
}

export type TicketStatus = 'new' | 'open' | 'pending' | 'on_hold' | 'resolved'

export interface SentMessage {
  /** Nobody was online: the message is a ticket now, and the answer comes by email. */
  by_email?: boolean
  created_at: string
  message_id: string
  ticket_id: string
  ticket_status: TicketStatus
}

export interface MessagePage {
  /** The conversation is a ticket left while nobody was online. */
  by_email?: boolean
  has_more: boolean
  messages: ChatMessage[]
  ticket_id: string
  ticket_status: TicketStatus
  unread_count: number
}

/** PostHog asked us to slow down. The chat waits longer before it asks again. */
export class RateLimited extends Error {}

export interface SupportApi {
  /** Which inbox it is, for the line under the composer. */
  inbox: 'posthog' | 'own'
  markRead: (session: string, ticket: string) => Promise<void>
  messages: (session: string, ticket: string, after?: string) => Promise<MessagePage>
  /** Whether a person is online to chat with now. Only our own inbox knows. */
  online?: () => Promise<boolean>
  send: (input: {
    session: string
    distinctId: string
    ticket: string | null
    message: string
    name: string | null
    email: string | null
  }) => Promise<SentMessage>
}

const TIMEOUT_MS = 10_000

export function supportApi({ host, token }: PostHogSupportConfig): SupportApi {
  const base = `${host}/api/conversations/v1/widget`
  async function call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-Conversations-Token': token },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 429) {
      throw new RateLimited('PostHog Support asked us to slow down')
    }
    if (!res.ok) {
      throw new Error(`PostHog Support answered ${res.status}`)
    }
    return (await res.json()) as T
  }
  return {
    inbox: 'posthog',
    send: ({ session, distinctId, ticket, message, name, email }) =>
      call<SentMessage>('/message', {
        method: 'POST',
        body: JSON.stringify({
          widget_session_id: session,
          distinct_id: distinctId,
          message,
          traits: { name, email },
          ticket_id: ticket,
          // Where the visitor was when they started, with no query: it can hold tokens.
          ...(ticket
            ? {}
            : { session_context: { current_url: location.origin + location.pathname } }),
        }),
      }),
    messages: (session, ticket, after) => {
      const query = new URLSearchParams({ widget_session_id: session, limit: '50' })
      if (after) {
        query.set('after', after)
      }
      return call<MessagePage>(`/messages/${encodeURIComponent(ticket)}?${query}`)
    },
    markRead: async (session, ticket) => {
      await call(`/messages/${encodeURIComponent(ticket)}/read`, {
        method: 'POST',
        body: JSON.stringify({ widget_session_id: session }),
      })
    },
  }
}

/** A message of the live chat, as Supsys answers it (app/lib/live-chat.server.ts there). */
interface LiveMessage {
  at: string
  from: 'visitor' | 'team'
  id: string
  name: string | null
  text: string
}

interface LivePage {
  agent: string | null
  messages: LiveMessage[]
  open: boolean
}

type LiveStart = { ok: true; token: string; page: LivePage } | { ok: false; code: string }

/**
 * The ticket id the browser keeps for a message left while nobody was online. No chat
 * stands behind it: the answer comes by email.
 */
export const LEFT_TICKET = 'left'

/** What the chat needs from the browser's storage; a test passes its own. */
export type ReadMark = Pick<Storage, 'getItem' | 'setItem'>

const READ_KEY = 'support-chat-read'
const TRAILING_SLASHES = /\/+$/u

const chatMessage = (message: LiveMessage): ChatMessage => ({
  id: message.id,
  content: message.text,
  created_at: message.at,
  author_type: message.from === 'visitor' ? 'customer' : 'human',
  ...(message.name ? { author_name: message.name } : {}),
})

/**
 * Our own support system. The first message opens a live chat with whoever is online;
 * when nobody is, it becomes a ticket and the answer comes by email. The ticket id the
 * browser keeps is the chat's token: only this browser can read the chat.
 *
 * Supsys counts nothing as read, so the chat does: an answer newer than the last time
 * the visitor had the chat open is unread.
 */
export function supsysApi(url: string, marks?: ReadMark): SupportApi {
  const base = `${url.replace(TRAILING_SLASHES, '')}/api/chat`
  async function call<T>(action: string, body: object): Promise<T> {
    const res = await fetch(`${base}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (res.status === 429) {
      throw new RateLimited('Our support system asked us to slow down')
    }
    // Nobody online answers 200 with a code; a blocked sender answers 403 the same way.
    if (!res.ok) {
      throw new Error(`Our support system answered ${res.status}`)
    }
    return (await res.json()) as T
  }
  const readAt = () => {
    try {
      return (marks ?? localStorage).getItem(READ_KEY) ?? ''
    } catch {
      return ''
    }
  }
  const markReadAt = (at: string) => {
    try {
      ;(marks ?? localStorage).setItem(READ_KEY, at)
    } catch {
      // Storage blocked: answers count as unread until the page is left.
    }
  }
  const page = (ticket: string, live: LivePage): MessagePage => ({
    ticket_id: ticket,
    ticket_status: live.open ? 'open' : 'resolved',
    messages: live.messages.map(chatMessage),
    has_more: false,
    unread_count: live.messages.filter((m) => m.from === 'team' && m.at > readAt()).length,
  })
  return {
    inbox: 'own',
    online: async () => (await call<{ online: boolean }>('status', {})).online,
    send: async ({ ticket, message, name, email }) => {
      if (ticket && ticket !== LEFT_TICKET) {
        const live = await call<LivePage>('send', { token: ticket, message })
        const sent = live.messages.filter((m) => m.from === 'visitor').at(-1)
        return {
          ticket_id: ticket,
          message_id: sent?.id ?? crypto.randomUUID(),
          ticket_status: 'open',
          created_at: sent?.at ?? new Date().toISOString(),
        }
      }
      const started = await call<LiveStart>('start', { email, name, message })
      if (started.ok) {
        const [first] = started.page.messages
        // What came before this chat is not unread.
        markReadAt(new Date().toISOString())
        return {
          ticket_id: started.token,
          message_id: first?.id ?? crypto.randomUUID(),
          ticket_status: 'new',
          created_at: first?.at ?? new Date().toISOString(),
        }
      }
      if (started.code !== 'offline') {
        throw new Error(`Our support system refused the chat: ${started.code}`)
      }
      await call<{ ok: boolean }>('ticket', { email, name, message })
      return {
        ticket_id: LEFT_TICKET,
        message_id: crypto.randomUUID(),
        ticket_status: 'new',
        created_at: new Date().toISOString(),
        by_email: true,
      }
    },
    messages: async (_session, ticket) => {
      if (ticket === LEFT_TICKET) {
        return {
          ticket_id: ticket,
          ticket_status: 'new',
          messages: [],
          has_more: false,
          unread_count: 0,
          by_email: true,
        }
      }
      return page(ticket, await call<LivePage>('messages', { token: ticket }))
    },
    markRead: async () => markReadAt(new Date().toISOString()),
  }
}

/**
 * On a dev server the chat opens no ticket. It answers once, after a moment, so the whole
 * conversation can be tried out.
 */
export function localSupportApi(): SupportApi {
  const log: ChatMessage[] = []
  let replied = false
  const stamp = () => new Date().toISOString()
  return {
    inbox: 'own',
    online: async () => true,
    send: async ({ ticket, message }) => {
      await new Promise((done) => setTimeout(done, 400))
      const sent: ChatMessage = {
        id: crypto.randomUUID(),
        content: message,
        author_type: 'customer',
        created_at: stamp(),
      }
      log.push(sent)
      if (!replied) {
        replied = true
        setTimeout(() => {
          log.push({
            id: crypto.randomUUID(),
            content:
              'This is a dev server, so no ticket was opened. On arakun.ai, our answer shows up here.',
            author_type: 'human',
            author_name: 'Arakun',
            created_at: stamp(),
          })
        }, 2500)
      }
      return {
        ticket_id: ticket ?? 'local',
        message_id: sent.id,
        ticket_status: 'new',
        created_at: sent.created_at,
      }
    },
    messages: async (_session, ticket, after) => ({
      ticket_id: ticket,
      ticket_status: 'open',
      messages: log.filter((message) => !after || message.created_at > after),
      has_more: false,
      unread_count: 0,
    }),
    markRead: async () => undefined,
  }
}

/** What the browser keeps so the visitor finds the conversation again on the next page. */
export interface Saved {
  /** A random id for the ticket's contact. It is not the analytics id. */
  distinctId: string
  email: string | null
  name: string | null
  /** The widget session: only this browser can read tickets opened with it. */
  session: string
  ticket: string | null
}

/** Who a conversation is with, as the first message tells PostHog. */
export type Contact = Pick<Saved, 'name' | 'email'>

/**
 * The name and email a message carries. What the visitor typed wins: the form shows only
 * when the kept details are incomplete, and an email kept from an older conversation may
 * be one they no longer read.
 */
export function contactFor(saved: Saved | null, typed: Contact | null): Contact {
  return typed ?? { name: saved?.name ?? null, email: saved?.email ?? null }
}

const KEY = 'support-chat'

export function loadSaved(): Saved | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null
    if (value && typeof value.session === 'string' && typeof value.distinctId === 'string') {
      return {
        session: value.session,
        distinctId: value.distinctId,
        ticket: typeof value.ticket === 'string' ? value.ticket : null,
        email: typeof value.email === 'string' ? value.email : null,
        name: typeof value.name === 'string' ? value.name : null,
      }
    }
  } catch {
    // Unreadable or blocked: the visitor starts a new conversation.
  }
  return null
}

export function save(saved: Saved | null) {
  try {
    if (saved) {
      localStorage.setItem(KEY, JSON.stringify(saved))
    } else {
      localStorage.removeItem(KEY)
    }
  } catch {
    // Storage blocked: the conversation lasts as long as this page.
  }
}

/** Merges new messages in by id, oldest first, and leaves out internal notes. */
export function merge(list: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(list.map((message) => [message.id, message]))
  for (const message of incoming) {
    if (!message.is_private) {
      byId.set(message.id, message)
    }
  }
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at))
}

/** Splits text into plain parts and web links, so a link in an answer can be clicked. */
export function linkParts(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = []
  let last = 0
  for (const match of text.matchAll(/https?:\/\/[^\s<>"')\]]+[^\s<>"')\].,;:!?]/gu)) {
    const at = match.index
    if (at > last) {
      parts.push({ text: text.slice(last, at) })
    }
    parts.push({ text: match[0], href: match[0] })
    last = at + match[0].length
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last) })
  }
  return parts
}

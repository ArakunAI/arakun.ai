/**
 * The customer's side of a ticket in our support system (Supsys), for /help/tickets. A
 * link in one of our emails opens a session there, kept as a cookie on its own host,
 * which is the same site as this one. So every call sends the cookie, and a write is JSON,
 * which the browser sends with this page's origin: the one Supsys accepts.
 */

let current: string | null = null

/** Called once in the browser, from the router's hydrate. */
export function setSupportUrl(url: string | null) {
  current = url
}

/** The support system's origin; null before hydration and where the Worker names none. */
export function supportUrl(): string | null {
  return current
}

export type TicketStatus = 'received' | 'open' | 'waiting' | 'on_hold' | 'resolved' | 'closed'

export interface TicketSummary {
  createdAt: string
  number: number
  status: TicketStatus
  title: string
  updatedAt: string
}

export interface TicketMessage {
  createdAt: string
  from: string
  id: string
  /** Written by the customer. */
  mine: boolean
  text: string
}

export type Ticket = TicketSummary & {
  csat: { score: number; comment: string | null } | null
  messages: TicketMessage[]
  /** The rating shows while the ticket is resolved or closed. */
  rateable: boolean
}

/** What a call came back with: the body, or the status it failed with (0 when it never arrived). */
export type PortalResult<T> = { ok: true; data: T } | { ok: false; status: number }

export interface PortalApi {
  rate: (ticket: number, score: number, comment: string) => Promise<PortalResult<unknown>>
  reply: (ticket: number, text: string) => Promise<PortalResult<{ message: TicketMessage }>>
  /** A new link for the ticket whose link expired in this browser. */
  resend: () => Promise<PortalResult<{ sent: boolean }>>
  ticket: (ticket: number) => Promise<PortalResult<Ticket>>
  tickets: () => Promise<PortalResult<{ tickets: TicketSummary[] }>>
}

const TIMEOUT_MS = 10_000
const TRAILING_SLASHES = /\/+$/u

export function portalApi(url: string): PortalApi {
  const base = `${url.replace(TRAILING_SLASHES, '')}/api/help/portal`
  async function call<T>(path: string, body?: object): Promise<PortalResult<T>> {
    try {
      const res = await fetch(`${base}${path}`, {
        method: body ? 'POST' : 'GET',
        credentials: 'include',
        headers: body
          ? { 'Content-Type': 'application/json', Accept: 'application/json' }
          : { Accept: 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!res.ok) {
        return { ok: false, status: res.status }
      }
      return { ok: true, data: (await res.json()) as T }
    } catch {
      return { ok: false, status: 0 }
    }
  }
  return {
    tickets: () => call('/tickets'),
    ticket: (ticket) => call(`/ticket?ticket=${ticket}`),
    reply: (ticket, text) => call('/ticket', { ticket, text }),
    rate: (ticket, score, comment) => call('/rate', { ticket, score, comment }),
    resend: () => call('/resend', {}),
  }
}

export interface TicketsSearch {
  /** `expired` or `invalid`: what became of the email link that led here. */
  link?: 'expired' | 'invalid'
  /** The ticket was opened just now, from the form. */
  opened?: boolean
  /** The score the rating opens with, as the email's link chose it. */
  rate?: number
  ticket?: number
}

const whole = (value: unknown, min: number, max: number): number | undefined => {
  const number = Number(value)
  return Number.isInteger(number) && number >= min && number <= max ? number : undefined
}

/** The page's address, read strictly: anything else in it is dropped. */
export function ticketsSearchOf(search: Record<string, unknown>): TicketsSearch {
  return {
    ticket: whole(search.ticket, 1, Number.MAX_SAFE_INTEGER),
    rate: whole(search.rate, 1, 5),
    opened: search.opened === true || search.opened === 'true' || undefined,
    link: search.link === 'expired' || search.link === 'invalid' ? search.link : undefined,
  }
}

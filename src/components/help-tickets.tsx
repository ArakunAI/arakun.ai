import { Link } from '@tanstack/react-router'
import type { FormEvent } from 'react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useSiteLanguage } from '#/i18n'
import { m } from '#/paraglide/messages'
import { rich } from '#/rich'
import { site } from '#/site'
import { intlLocales } from '#/site-language'
import { supportConfig } from '#/support-chat'
import type {
  PortalApi,
  Ticket,
  TicketStatus,
  TicketSummary,
  TicketsSearch,
} from '#/support-portal'
import { portalApi } from '#/support-portal'

const noSubscribe = () => () => undefined

/** The portal's API; null before hydration and where the Worker names no support system. */
function usePortalApi(): PortalApi | null {
  const config = useSyncExternalStore(noSubscribe, supportConfig, () => null)
  return useMemo(() => (config?.kind === 'supsys' ? portalApi(config.url) : null), [config])
}

const statusLabel: Record<TicketStatus, () => string> = {
  received: m.tickets_status_received,
  open: m.tickets_status_open,
  waiting: m.tickets_status_waiting,
  on_hold: m.tickets_status_on_hold,
  resolved: m.tickets_status_resolved,
  closed: m.tickets_status_closed,
}

function Mail() {
  return (
    <p className="tk-note">
      {rich(m.help_email({ email: site.supportEmail }), {
        mail: (text) => <a href={`mailto:${site.supportEmail}`}>{text}</a>,
      })}
    </p>
  )
}

function useDate() {
  const locale = intlLocales[useSiteLanguage()]
  return (iso: string) =>
    new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
}

/** What became of the email link that led here, with a new one on request when it expired. */
function LinkNotice({ api, link }: { api: PortalApi; link: NonNullable<TicketsSearch['link']> }) {
  const [sent, setSent] = useState<boolean | null>(null)
  if (link === 'invalid') {
    return <p className="tk-notice">{m.tickets_link_invalid()}</p>
  }
  const resend = async () => {
    const result = await api.resend()
    setSent(result.ok && result.data.sent)
  }
  return (
    <div className="tk-notice">
      <p>{sent ? m.tickets_link_sent() : m.tickets_link_expired()}</p>
      {sent === false ? <p role="alert">{m.tickets_failed()}</p> : null}
      {sent ? null : (
        <button className="btn" data-tone="primary" onClick={resend} type="button">
          {m.tickets_link_resend()}
        </button>
      )}
    </div>
  )
}

function TicketList({ tickets }: { tickets: TicketSummary[] }) {
  const date = useDate()
  if (tickets.length === 0) {
    return (
      <div className="tk-empty">
        <p>{m.tickets_none()}</p>
        <Mail />
      </div>
    )
  }
  return (
    <ul className="tk-list">
      {tickets.map((ticket) => (
        <li key={ticket.number}>
          <Link search={{ ticket: ticket.number }} to="/help/tickets">
            <span className="tk-num">#{ticket.number}</span>
            <span className="tk-title">{ticket.title}</span>
            <span className="tk-status" data-status={ticket.status}>
              {statusLabel[ticket.status]()}
            </span>
            <time dateTime={ticket.updatedAt}>{date(ticket.updatedAt)}</time>
          </Link>
        </li>
      ))}
    </ul>
  )
}

const SCORES = [1, 2, 3, 4, 5] as const

/** The rating of a resolved or closed ticket, with the score an email's link chose. */
function Rating({ api, preset, ticket }: { api: PortalApi; preset?: number; ticket: Ticket }) {
  const [score, setScore] = useState(ticket.csat?.score ?? preset ?? 0)
  const [comment, setComment] = useState(ticket.csat?.comment ?? '')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setState('sending')
    const result = await api.rate(ticket.number, score, comment.trim())
    setState(result.ok ? 'sent' : 'failed')
  }
  if (state === 'sent') {
    return <p className="tk-notice">{m.tickets_rate_thanks()}</p>
  }
  return (
    <form className="tk-form" id="rate" onSubmit={submit}>
      <fieldset>
        <legend>{m.tickets_rate_title()}</legend>
        <div className="tk-scores">
          {SCORES.map((value) => (
            <label key={value}>
              <input
                checked={score === value}
                name="score"
                onChange={() => setScore(value)}
                required
                type="radio"
                value={value}
              />
              <span>{value}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="tk-field">
        <span>{m.tickets_rate_comment()}</span>
        <textarea
          maxLength={2000}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
          value={comment}
        />
      </label>
      {state === 'failed' ? <p role="alert">{m.tickets_failed()}</p> : null}
      <button
        className="btn"
        data-tone="primary"
        disabled={state === 'sending' || score === 0}
        type="submit"
      >
        {m.tickets_rate_send()}
      </button>
    </form>
  )
}

function TicketView({
  api,
  onChange,
  opened,
  rate,
  ticket,
}: {
  api: PortalApi
  onChange: () => void
  opened?: boolean
  rate?: number
  ticket: Ticket
}) {
  const date = useDate()
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle')
  const closed = ticket.status === 'closed'
  const reply = async (event: FormEvent) => {
    event.preventDefault()
    const body = text.trim()
    if (!body) {
      return
    }
    setState('sending')
    const result = await api.reply(ticket.number, body)
    if (result.ok) {
      setText('')
      setState('idle')
      onChange()
    } else {
      setState('failed')
    }
  }
  return (
    <article className="tk-ticket">
      <Link className="tk-back" to="/help/tickets">
        {m.tickets_back()}
      </Link>
      {opened ? <p className="tk-notice">{m.tickets_opened()}</p> : null}
      <header>
        <h2>
          <span className="tk-num">#{ticket.number}</span> {ticket.title}
        </h2>
        <span className="tk-status" data-status={ticket.status}>
          {statusLabel[ticket.status]()}
        </span>
      </header>
      <ol className="tk-thread">
        {ticket.messages.map((message) => (
          <li data-from={message.mine ? 'me' : 'team'} key={message.id}>
            <div className="tk-who">
              <strong>{message.mine ? m.tickets_you() : message.from}</strong>
              <time dateTime={message.createdAt}>{date(message.createdAt)}</time>
            </div>
            <p>{message.text}</p>
          </li>
        ))}
      </ol>
      {ticket.rateable ? <Rating api={api} preset={rate} ticket={ticket} /> : null}
      {closed ? (
        <p className="tk-note">{m.tickets_closed()}</p>
      ) : (
        <form className="tk-form" onSubmit={reply}>
          <label className="tk-field">
            <span>{m.tickets_reply_label()}</span>
            <textarea
              maxLength={10_000}
              onChange={(event) => setText(event.target.value)}
              required
              rows={4}
              value={text}
            />
          </label>
          {state === 'failed' ? <p role="alert">{m.tickets_failed()}</p> : null}
          <button
            className="btn"
            data-tone="primary"
            disabled={state === 'sending' || !text.trim()}
            type="submit"
          >
            {m.tickets_reply_send()}
          </button>
        </form>
      )}
    </article>
  )
}

type Loaded =
  | { kind: 'loading' }
  | { kind: 'list'; tickets: TicketSummary[] }
  | { kind: 'ticket'; ticket: Ticket }
  /** No session reaches it: the link was never opened in this browser, or it is another's ticket. */
  | { kind: 'none' }
  | { kind: 'failed' }

/** The tickets this browser's session reaches, or one of them with its thread. */
export function HelpTickets({ search }: { search: TicketsSearch }) {
  const api = usePortalApi()
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
  const { ticket: number } = search

  const load = useCallback(async () => {
    if (!api) {
      return
    }
    if (number) {
      const result = await api.ticket(number)
      if (result.ok) {
        setLoaded({ kind: 'ticket', ticket: result.data })
        return
      }
      setLoaded({ kind: result.status === 0 || result.status >= 500 ? 'failed' : 'none' })
      return
    }
    const result = await api.tickets()
    if (result.ok) {
      setLoaded({ kind: 'list', tickets: result.data.tickets })
      return
    }
    // Without a session Supsys lists nothing: the same as no tickets.
    setLoaded(
      result.status === 0 || result.status >= 500
        ? { kind: 'failed' }
        : { kind: 'list', tickets: [] }
    )
  }, [api, number])

  useEffect(() => {
    setLoaded({ kind: 'loading' })
    void load()
  }, [load])

  if (!api) {
    // The server's render, and a site whose tickets are not here yet.
    return (
      <div className="tk-empty">
        <p>{m.tickets_unavailable()}</p>
        <Mail />
      </div>
    )
  }
  return (
    <>
      {search.link ? <LinkNotice api={api} link={search.link} /> : null}
      {loaded.kind === 'loading' ? <p className="tk-note">{m.tickets_loading()}</p> : null}
      {loaded.kind === 'failed' ? (
        <div className="tk-empty">
          <p role="alert">{m.tickets_failed()}</p>
          <Mail />
        </div>
      ) : null}
      {loaded.kind === 'none' ? (
        <div className="tk-empty">
          <p>{m.tickets_not_yours()}</p>
          <Link className="tk-back" to="/help/tickets">
            {m.tickets_back()}
          </Link>
        </div>
      ) : null}
      {loaded.kind === 'list' ? <TicketList tickets={loaded.tickets} /> : null}
      {loaded.kind === 'ticket' ? (
        <TicketView
          api={api}
          onChange={load}
          opened={search.opened}
          rate={search.rate}
          ticket={loaded.ticket}
        />
      ) : null}
    </>
  )
}

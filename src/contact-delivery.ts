import { env } from 'cloudflare:workers'
import { getRequest } from '@tanstack/react-start/server'
import type { ContactInput, Destination } from '#/contact'
import {
  CONTACT_FROM,
  contactErrors,
  destinationOf,
  detailsOf,
  mailOf,
  SOURCE,
  scrub,
  scrubKeys,
  supportTicketOf,
  titleOf,
} from '#/contact'
import { isLocalHost } from '#/download-links'

/**
 * Sends a message from the contact form (src/contact.ts) where its topic says: a ticket
 * in PostHog Support, a customer request in Linear, or an email. Only the server
 * function imports this file, so the keys and bindings never reach the browser.
 *
 * A message from a developer's machine reaches no inbox: the Worker logs the ticket or
 * the issue it would open, and the dev server only simulates the email.
 */

interface ContactEnv {
  CONTACT_EMAIL?: SendEmail
  CONTACT_LIMIT?: RateLimit
  LINEAR_API_KEY?: string
  LINEAR_TEAM_ID?: string
  POSTHOG_PROJECT_ID?: string
  POSTHOG_SUPPORT_KEY?: string
  SUPSYS_FORMS_TOKEN?: string
  SUPSYS_URL?: string
}
// Each may be missing: a preview Worker has none of them. The form then offers the
// address to write to instead.
const config = env as ContactEnv

const TIMEOUT_MS = 10_000

export async function deliver(input: ContactInput): Promise<void> {
  const request = getRequest()
  if (config.CONTACT_LIMIT) {
    // Cloudflare sets the visitor's IP on every request that reaches the Worker.
    const visitor = request.headers.get('cf-connecting-ip') ?? 'unknown'
    if (!(await config.CONTACT_LIMIT.limit({ key: visitor })).success) {
      throw new Error(contactErrors.busy)
    }
  }
  const local = isLocalHost(new URL(request.url).hostname)
  const to = destinationOf(input.topic, input.founder)
  try {
    if (to.kind === 'support') {
      await toSupport(input, local, request.headers.get('cf-connecting-ip'))
    } else if (to.kind === 'linear') {
      await toLinear(input, to, local)
    } else {
      await toInbox(input, to.to)
    }
  } catch (error) {
    // The page shows the visitor where to write instead. The error report (src/start.ts)
    // keeps the reason, as the cause.
    throw new Error(contactErrors.failed, { cause: error })
  }
}

/** PostHog's own API. The reverse proxy in POSTHOG_HOST only takes events. */
const POSTHOG_API = 'https://us.posthog.com'

/**
 * A ticket in our PostHog Support inbox. It opens as an email ticket: Support emails the
 * visitor from our support address, and their reply joins the ticket. A widget ticket
 * can't do that. The visitor never sees the widget, so its replies went out by a
 * Workflow email, and an answer to that email opened a new ticket.
 *
 * The message goes in a note on the ticket, not in the email (supportTicketOf). Compose
 * and notes return the first result when a request repeats, so a retry after a failed
 * note sends no second email.
 */
async function toSupport(input: ContactInput, local: boolean, visitor: string | null) {
  if (!local && config.SUPSYS_URL && config.SUPSYS_FORMS_TOKEN) {
    await toSupsys(input, config.SUPSYS_URL, config.SUPSYS_FORMS_TOKEN, visitor)
    return
  }
  const ticket = supportTicketOf(input)
  if (local) {
    console.info('contact form: would open a PostHog Support ticket', {
      to: input.email,
      ...ticket,
    })
    return
  }
  const key = config.POSTHOG_SUPPORT_KEY
  const project = config.POSTHOG_PROJECT_ID
  if (!(key && project)) {
    throw new Error(
      'PostHog Support is not set up: POSTHOG_SUPPORT_KEY or POSTHOG_PROJECT_ID is empty'
    )
  }
  const tickets = `${POSTHOG_API}/api/projects/${project}/conversations/tickets`
  const post = async (url: string, body: Record<string, unknown>) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) {
      const why = (await res.text().catch(() => '')).slice(0, 200)
      throw new Error(`PostHog Support answered ${res.status}: ${why}`)
    }
    return (await res.json().catch(() => null)) as { id?: string } | null
  }
  const created = await post(`${tickets}/compose/`, {
    recipient_email: input.email,
    email_subject: ticket.subject,
    message: ticket.message,
    tags: ['contact-form'],
  })
  if (!created?.id) {
    throw new Error('PostHog Support did not return the new ticket')
  }
  await post(`${tickets}/${created.id}/notes/`, { message: ticket.note })
}

const TRAILING_SLASHES = /\/+$/u

/**
 * A ticket in our own support system (Supsys), where the Worker names it and holds the
 * token of its form API (the secret SUPSYS_FORMS_TOKEN). Supsys opens the ticket, emails
 * the visitor from our support address when we answer, and shows it on /help/tickets.
 * The visitor's IP goes along for its block list only: Supsys keeps a code of it, never
 * the address.
 */
async function toSupsys(input: ContactInput, url: string, token: string, visitor: string | null) {
  const res = await fetch(`${url.replace(TRAILING_SLASHES, '')}/api/forms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      email: input.email,
      name: input.name || null,
      subject: titleOf(input.message, 'A question about Arakun'),
      message: `${scrubKeys(input.message)}\n\n${detailsOf(input)}${SOURCE}`,
      form: 'website',
      ...(visitor ? { ip: visitor } : {}),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) {
    const why = (await res.text().catch(() => '')).slice(0, 200)
    throw new Error(`Our support system answered ${res.status}: ${why}`)
  }
}

type Linear = <T>(query: string, variables: Record<string, unknown>) => Promise<T>

function linearApi(key: string): Linear {
  return async <T>(query: string, variables: Record<string, unknown>) => {
    const res = await fetch('https://api.linear.app/graphql', {
      method: 'POST',
      // A personal API key goes as it is, with no Bearer.
      headers: { 'Content-Type': 'application/json', Authorization: key },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = (await res.json().catch(() => null)) as {
      data?: T
      errors?: { message?: string }[]
    } | null
    if (!(res.ok && body?.data) || body.errors?.length) {
      const why = body?.errors?.map((error) => error.message).join('; ') || 'no data'
      throw new Error(`Linear answered ${res.status}: ${why}`)
    }
    return body.data
  }
}

/** The Linear team that tracks the website, found by its key so no id has to be set. */
const WEBSITE_TEAM = 'WEBSITE'

/**
 * An issue in the team's default state, where a person triages it, with the message as a
 * customer request on it. Linear copies the app team's issues to the app's public GitHub
 * repository, so the issue holds the message with links, emails, keys and paths taken
 * out. The rest of the message stays in the customer request, which stays in Linear, and
 * the email only names the customer. A problem in the docs goes to the website's team.
 */
async function toLinear(
  input: ContactInput,
  { label, team }: Extract<Destination, { kind: 'linear' }>,
  local: boolean
) {
  const kind = {
    app: label === 'Bug' ? 'Bug report' : 'Feature request',
    website: 'Docs report',
  }[team]
  const issue = {
    title: titleOf(input.message, `${kind} from arakun.ai`),
    description: `${scrub(input.message)}\n\n${detailsOf(input)}${SOURCE} The full message is in the customer request.`,
  }
  const need = `${scrubKeys(input.message)}\n\n${detailsOf(input)}${SOURCE}`
  if (local) {
    console.info('contact form: would file a Linear customer request', {
      team,
      label,
      issue,
      need,
      customer: input.email || null,
    })
    return
  }
  const key = config.LINEAR_API_KEY
  const appTeamId = config.LINEAR_TEAM_ID
  if (!(key && appTeamId)) {
    throw new Error('Linear is not set up: LINEAR_API_KEY or LINEAR_TEAM_ID is empty')
  }
  const linear = linearApi(key)
  const teamId = team === 'app' ? appTeamId : await teamIdOf(linear, WEBSITE_TEAM)
  const [labelIds, customerId] = await Promise.all([
    labelIdsOf(linear, teamId, label),
    input.email ? customerOf(linear, input.email) : null,
  ])
  const created = await linear<{
    issueCreate: { success: boolean; issue: { id: string } | null }
  }>(
    'mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id } } }',
    { input: { ...issue, teamId, labelIds } }
  )
  const issueId = created.issueCreate.issue?.id
  if (!(created.issueCreate.success && issueId)) {
    throw new Error('Linear did not create the issue')
  }
  const filed = await linear<{ customerNeedCreate: { success: boolean } }>(
    'mutation($input: CustomerNeedCreateInput!) { customerNeedCreate(input: $input) { success } }',
    { input: { issueId, body: need, ...(customerId ? { customerId } : {}) } }
  )
  if (!filed.customerNeedCreate.success) {
    throw new Error('Linear did not create the customer request')
  }
}

/** A team's id from its key, such as WEBSITE. */
async function teamIdOf(linear: Linear, key: string): Promise<string> {
  const data = await linear<{ teams: { nodes: { id: string }[] } }>(
    'query($key: String!) { teams(filter: { key: { eq: $key } }) { nodes { id } } }',
    { key }
  )
  const id = data.teams.nodes[0]?.id
  if (!id) {
    throw new Error(`Linear has no team with the key ${key}`)
  }
  return id
}

/** The label's id, from the team or the workspace. A label that is gone is left off. */
async function labelIdsOf(linear: Linear, teamId: string, name: string): Promise<string[]> {
  const data = await linear<{
    issueLabels: { nodes: { id: string; name: string; team: { id: string } | null }[] }
  }>(
    'query($name: String!) { issueLabels(filter: { name: { eq: $name } }) { nodes { id name team { id } } } }',
    { name }
  )
  const found = data.issueLabels.nodes.find(
    (node) => node.name === name && (node.team === null || node.team.id === teamId)
  )
  return found ? [found.id] : []
}

/**
 * The customer for an email address, made the first time it writes. A person, not a
 * company: the address is its external id and its name, as for feedback from the app.
 */
async function customerOf(linear: Linear, email: string): Promise<string | null> {
  const data = await linear<{
    customerUpsert: { success: boolean; customer: { id: string } | null }
  }>(
    'mutation($input: CustomerUpsertInput!) { customerUpsert(input: $input) { success customer { id } } }',
    { input: { externalId: email, name: email } }
  )
  return data.customerUpsert.customer?.id ?? null
}

/** An email to one of our inboxes. Reply-To is the visitor, so a reply goes to them. */
async function toInbox(input: ContactInput, to: string) {
  const mailer = config.CONTACT_EMAIL
  if (!mailer) {
    throw new Error('Email is not set up: the CONTACT_EMAIL binding is missing')
  }
  // Plain text: it goes to our own inboxes, and the visitor's words stay as they wrote them.
  await mailer.send({
    from: { email: CONTACT_FROM, name: 'arakun.ai contact form' },
    to,
    replyTo: input.name ? { email: input.email, name: input.name } : input.email,
    ...mailOf(input),
  })
}

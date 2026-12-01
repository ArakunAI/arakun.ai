import { env } from 'cloudflare:workers'
import { getRequest } from '@tanstack/react-start/server'
import type { ContactInput } from '#/contact'
import {
  CONTACT_FROM,
  contactErrors,
  destinationOf,
  founderOf,
  platformLabel,
  scrub,
  scrubKeys,
  titleOf,
  topicOf,
} from '#/contact'
import { isLocalHost } from '#/download-links'

/**
 * Sends a message from the contact form (src/contact.ts) where its topic says: a ticket
 * in PostHog Support, a customer request in Linear, or an email. Only the server
 * function imports this file, so the keys and bindings never reach the browser.
 *
 * A message from a developer's machine reaches no inbox: the Worker logs the ticket or
 * the issue it would open, and Wrangler only simulates the email.
 */

interface ContactEnv {
  CONTACT_EMAIL?: SendEmail
  CONTACT_LIMIT?: RateLimit
  LINEAR_API_KEY?: string
  LINEAR_TEAM_ID?: string
  POSTHOG_HOST?: string
  POSTHOG_SUPPORT_TOKEN?: string
}
// Each may be missing: a preview Worker has none of them. The form then offers the
// address to write to instead.
const config = env as ContactEnv

const TIMEOUT_MS = 10_000
const SOURCE = 'Sent with the contact form on arakun.dev.'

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
      await toSupport(input, local)
    } else if (to.kind === 'linear') {
      await toLinear(input, to.label, local)
    } else {
      await toInbox(input, to.to)
    }
  } catch (error) {
    // The page shows the visitor where to write instead. The error report (src/start.ts)
    // keeps the reason, as the cause.
    throw new Error(contactErrors.failed, { cause: error })
  }
}

/** The platform line, where the form asked for one. */
const platformLine = (input: ContactInput) =>
  input.platform ? `Platform: ${platformLabel(input.platform)}\n` : ''

/**
 * A ticket in our PostHog Support inbox, through the endpoint PostHog's support widget
 * uses. The name and email go in the ticket's contact fields, so a reply reaches the
 * visitor by email. The ticket is not tied to the visit: it gets an id of its own.
 */
async function toSupport(input: ContactInput, local: boolean) {
  const body = {
    message: `${scrubKeys(input.message)}\n\n${platformLine(input)}${SOURCE}`,
    traits: { name: input.name || null, email: input.email },
    // A new ticket. The Worker never reads it back, so it needs no session to return to.
    ticket_id: null,
    widget_session_id: crypto.randomUUID(),
    distinct_id: crypto.randomUUID(),
  }
  if (local) {
    console.info('contact form: would open a PostHog Support ticket', body)
    return
  }
  const token = config.POSTHOG_SUPPORT_TOKEN
  const host = config.POSTHOG_HOST
  if (!(token && host)) {
    throw new Error('PostHog Support is not set up: POSTHOG_SUPPORT_TOKEN or POSTHOG_HOST is empty')
  }
  const res = await fetch(`${host}/api/conversations/v1/widget/message`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Conversations-Token': token },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) {
    const why = (await res.text().catch(() => '')).slice(0, 200)
    throw new Error(`PostHog Support answered ${res.status}: ${why}`)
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

/**
 * An issue in the team's default state, where a person triages it, with the message as a
 * customer request on it. Linear copies the team's issues to the app's public GitHub
 * repository, so the issue holds the message with links, emails, keys and paths taken
 * out. The rest of the message stays in the customer request, which stays in Linear, and
 * the email only names the customer.
 */
async function toLinear(input: ContactInput, label: 'Bug' | 'Feature', local: boolean) {
  const kind = label === 'Bug' ? 'Bug report' : 'Feature request'
  const issue = {
    title: titleOf(input.message, `${kind} from arakun.dev`),
    description: `${scrub(input.message)}\n\n${platformLine(input)}${SOURCE} The full message is in the customer request.`,
  }
  const need = `${scrubKeys(input.message)}\n\n${platformLine(input)}${SOURCE}`
  if (local) {
    console.info('contact form: would file a Linear customer request', {
      label,
      issue,
      need,
      customer: input.email || null,
    })
    return
  }
  const key = config.LINEAR_API_KEY
  const teamId = config.LINEAR_TEAM_ID
  if (!(key && teamId)) {
    throw new Error('Linear is not set up: LINEAR_API_KEY or LINEAR_TEAM_ID is empty')
  }
  const linear = linearApi(key)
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
    from: { email: CONTACT_FROM, name: 'arakun.dev contact form' },
    to,
    replyTo: input.name ? { email: input.email, name: input.name } : input.email,
    subject: `${subjectOf(input)} from ${input.name || input.email}`,
    text: mailText(input),
  })
}

function subjectOf(input: ContactInput) {
  if (input.topic === 'sales') {
    return 'Sales question'
  }
  if (input.topic === 'privacy') {
    return 'Privacy request'
  }
  return input.founder ? `Message for ${founderOf(input.founder).name}` : 'Message'
}

/** The message, then the facts a reader looks for, then how to answer. */
function mailText(input: ContactInput) {
  const facts = [
    ['Topic', topicOf(input.topic).label],
    ['Name', input.name],
    ['Email', input.email],
    ['Company', input.company],
  ]
    .filter(([, value]) => value !== '')
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n')
  return `${scrubKeys(input.message)}\n\n---\n${facts}\n\n${SOURCE} Reply to this email to answer.\n`
}

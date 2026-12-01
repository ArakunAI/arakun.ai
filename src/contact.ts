import { site } from './site.ts'

/**
 * The contact form (src/routes/contact.tsx): what a visitor can write to us about, and
 * where each kind of message goes. The server picks the place from the topic, so a
 * visitor never names an address, an inbox or a team.
 *
 * - Help: a ticket in our support inbox in PostHog, where we answer by email.
 * - Bugs and ideas: a customer request in Linear, as the app files its feedback
 *   (cloud/src/feedback.ts in the app's repository).
 * - Sales, privacy and the founders: an email to that address.
 *
 * src/contact-send.ts is the server function, and src/contact-delivery.ts sends the
 * message. This file is shared with the page, so it holds no secret and reads no binding.
 * It imports nothing else, so its test runs in plain Node.
 */

/** Where a message goes. */
export type Destination =
  | { kind: 'support' }
  | { kind: 'linear'; label: 'Bug' | 'Feature' }
  | { kind: 'email'; to: string }

/** The founders a visitor can write to, by their id in src/blog-data.ts. */
export const founders = [
  { id: 'karlo-aldrete', name: 'Karlo', email: site.teamEmails['karlo-aldrete'] },
  { id: 'rik-visser', name: 'Rik', email: site.teamEmails['rik-visser'] },
] as const

export type FounderId = (typeof founders)[number]['id']

export const platforms = [
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
  { id: 'windows', label: 'Windows' },
  { id: 'none', label: 'Not installed yet' },
] as const

export type PlatformId = (typeof platforms)[number]['id']

/**
 * The topics, in the order the form lists them. `to` is where the message goes, and
 * `founder` stands for the founder the visitor picks. The flags say what else the form
 * asks: the founder, the platform, a name and a company. `email` is required where a
 * person writes back.
 */
export const topics = [
  {
    id: 'help',
    label: 'Get help with Arakun',
    hint: 'A question, or something that does not work for you.',
    to: { kind: 'support' },
    platform: true,
    name: true,
    company: false,
    email: 'required',
  },
  {
    id: 'bug',
    label: 'Report a bug',
    hint: 'Something broke, or does the wrong thing.',
    to: { kind: 'linear', label: 'Bug' },
    platform: true,
    name: false,
    company: false,
    email: 'optional',
  },
  {
    id: 'feature',
    label: 'Suggest a feature',
    hint: 'An idea for what Arakun should do next.',
    to: { kind: 'linear', label: 'Feature' },
    platform: false,
    name: false,
    company: false,
    email: 'optional',
  },
  {
    id: 'sales',
    label: 'Sales and partnerships',
    hint: 'Teams, Pro, a commercial license or working together.',
    to: { kind: 'email', to: site.salesEmail },
    platform: false,
    name: true,
    company: true,
    email: 'required',
  },
  {
    id: 'privacy',
    label: 'Privacy and your data',
    hint: 'Ask what we hold about you, or ask us to delete it.',
    to: { kind: 'email', to: site.privacyEmail },
    platform: false,
    name: true,
    company: false,
    email: 'required',
  },
  {
    id: 'founder',
    label: 'Write to a founder',
    hint: 'Straight to the inbox of Karlo or Rik.',
    to: 'founder',
    platform: false,
    name: true,
    company: false,
    email: 'required',
  },
] as const satisfies readonly {
  id: string
  label: string
  hint: string
  to: Destination | 'founder'
  platform: boolean
  name: boolean
  company: boolean
  email: 'required' | 'optional'
}[]

export type Topic = (typeof topics)[number]
export type TopicId = Topic['id']

export const isTopicId = (value: unknown): value is TopicId =>
  topics.some((topic) => topic.id === value)

export const isFounderId = (value: unknown): value is FounderId =>
  founders.some((founder) => founder.id === value)

export const topicOf = (id: TopicId): Topic => topics.find((topic) => topic.id === id) ?? topics[0]

export const founderOf = (id: FounderId) =>
  founders.find((founder) => founder.id === id) ?? founders[0]

export const platformLabel = (id: PlatformId) =>
  platforms.find((platform) => platform.id === id)?.label ?? id

/** Where a topic's messages go, in a few words: for the list of topics and its link card. */
export function routeLabel(topic: Topic): string {
  if (topic.to === 'founder') {
    return founders.map((founder) => `${founder.email.split('@')[0]}@`).join(' or ')
  }
  if (topic.to.kind === 'support') {
    return 'Support inbox'
  }
  return topic.to.kind === 'linear' ? 'Issue tracker' : topic.to.to
}

/** Where a message on this topic goes. A message to a founder goes to the one picked. */
export function destinationOf(topic: TopicId, founder: FounderId | null): Destination {
  const { to } = topicOf(topic)
  return to === 'founder' ? { kind: 'email', to: founderOf(founder ?? founders[0].id).email } : to
}

/**
 * Every address the form sends to. The `send_email` binding in wrangler.jsonc allows
 * these and no others, so a mistake here can't mail anyone else (src/contact.test.ts
 * checks that the two agree).
 */
export const mailRecipients = [
  ...new Set([
    ...topics.flatMap((topic) =>
      typeof topic.to === 'object' && topic.to.kind === 'email' ? [topic.to.to] : []
    ),
    ...founders.map((founder) => founder.email),
  ]),
]

/** The address messages come from. wrangler.jsonc allows only this one as the sender. */
export const CONTACT_FROM = 'contact@arakun.dev'

/** The address to write to when the form fails: the inbox the message was meant for. */
export function fallbackAddress(topic: TopicId, founder: FounderId | null): string {
  const to = destinationOf(topic, founder)
  return to.kind === 'email' ? to.to : site.supportEmail
}

/** Long enough for a full bug report, short enough that nobody pastes a log file. */
export const MAX_MESSAGE = 5000
const MAX_NAME = 100
const MAX_EMAIL = 254
// Loose on purpose: it catches typos, and the characters that have a meaning in a mail header.
const EMAIL = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[^\s@<>()[\],;:"]+$/u
const SPACES = /\s+/gu

export const isEmail = (value: string) => value.length <= MAX_EMAIL && EMAIL.test(value)

/** What the visitor sees when a message is refused. The page shows these as they are. */
export const contactErrors = {
  topic: 'Pick what your message is about.',
  founder: 'Pick who to write to.',
  message: 'Write your message first.',
  long: `Keep your message under ${MAX_MESSAGE} characters.`,
  email: 'Enter a valid email address.',
  busy: 'Too many messages from your network. Wait a minute, then try again.',
  failed: 'We could not send your message.',
} as const

export interface ContactInput {
  company: string
  /** Lower case. Empty where it is optional and was left out. */
  email: string
  founder: FounderId | null
  message: string
  name: string
  platform: PlatformId | null
  topic: TopicId
  /** A field people never see. Bots fill it in. */
  website: string
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const oneLine = (value: string, max: number) => value.replace(SPACES, ' ').slice(0, max)

/** The message as the server takes it, or an error the page can show. */
export function parseContact(data: unknown): ContactInput {
  const input = (data ?? {}) as Record<string, unknown>
  if (!isTopicId(input.topic)) {
    throw new Error(contactErrors.topic)
  }
  const topic = topicOf(input.topic)
  const founder = topic.to === 'founder' ? input.founder : null
  if (topic.to === 'founder' && !isFounderId(founder)) {
    throw new Error(contactErrors.founder)
  }
  const message = text(input.message)
  if (!message) {
    throw new Error(contactErrors.message)
  }
  if (message.length > MAX_MESSAGE) {
    throw new Error(contactErrors.long)
  }
  const email = text(input.email).toLowerCase()
  if ((email || topic.email === 'required') && !isEmail(email)) {
    throw new Error(contactErrors.email)
  }
  const platform =
    topic.platform && platforms.some((p) => p.id === input.platform)
      ? (input.platform as PlatformId)
      : null
  return {
    topic: topic.id,
    founder: isFounderId(founder) ? founder : null,
    message,
    email,
    name: topic.name ? oneLine(text(input.name), MAX_NAME) : '',
    company: topic.company ? oneLine(text(input.company), MAX_NAME) : '',
    platform,
    website: text(input.website),
  }
}

const LINKS = /\b(?:[a-z][a-z\d+.-]*:\/\/|www\.)\S+/giu
const EMAILS = /[^\s@<>()[\]"'`,;:]+@[^\s@<>()[\]"'`,;:]+\.[a-z]{2,}/giu
const KEYS =
  /\b(?:(?:sk|pk|rk)-[\w-]{12,}|gh[pousr]_[A-Za-z\d]{20,}|github_pat_\w{20,}|xox[abprs]-[\w-]{10,}|lin_(?:api|oauth)_\w{20,}|ph[cx]_\w{20,}|AKIA[\dA-Z]{16}|eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,})/gu
// Long runs of letters and digits mixed, such as an API key with no known prefix.
const LONG_SECRETS = /\b(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{32,}\b/gu
// Two or more steps after a slash or a backslash: /home/ann/app, ~/code, C:\Users\ann.
const PATHS = /(?<=^|[\s("'`=])(?:~|\.{1,2}|[A-Za-z]:)?(?:[\\/][^\s\\/"'`()<>]+){2,}[\\/]?/gmu
const TRAILING = /[.,;:!?]+$/u

/**
 * Takes out keys and tokens of a known shape, such as an API key pasted with an error.
 * No message keeps them, wherever it goes. Other long ids stay: a privacy request needs
 * the id in the app's telemetry-id file.
 */
export const scrubKeys = (value: string) => value.replace(KEYS, '[key]')

/**
 * Takes out what must not become public: links, email addresses, keys and tokens, and
 * file paths. Linear copies its issues to the app's public GitHub repository, so the
 * issue gets this text; the customer request keeps the rest of the message.
 */
export function scrub(value: string): string {
  return (
    scrubKeys(value)
      .replace(LINKS, '[link]')
      .replace(EMAILS, '[email]')
      .replace(LONG_SECRETS, '[key]')
      // Punctuation after a path ends the sentence, not the path.
      .replace(PATHS, (path) => `[path]${TRAILING.exec(path)?.[0] ?? ''}`)
  )
}

const TITLE = 80

/** A title from the first line of the message, cut at a word near 80 characters. */
export function titleOf(message: string, fallback: string): string {
  const line =
    scrub(message)
      .split('\n')
      .map((part) => part.replace(SPACES, ' ').trim())
      .find((part) => part.length > 0) ?? ''
  if (!line) {
    return fallback
  }
  if (line.length <= TITLE) {
    return line
  }
  const cut = line.slice(0, TITLE)
  const space = cut.lastIndexOf(' ')
  return `${(space > TITLE / 2 ? cut.slice(0, space) : cut).trimEnd()}…`
}

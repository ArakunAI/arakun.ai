import { InputError } from './input-error.ts'
import { site } from './site.ts'
import type { SiteLanguage } from './site-language.ts'
import { isSiteLanguage, sourceLanguage } from './site-language.ts'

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
 * It imports only plain modules, so its test runs in plain Node.
 */

/** Where a message goes. */
export type Destination =
  | { kind: 'support' }
  /** `team` is the app's team, or the website's for a problem in the docs. */
  | { kind: 'linear'; label: 'Bug' | 'Feature'; team: 'app' | 'website' }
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

/** What a data request asks us to do, in the order the form lists them. */
export const requestKinds = [
  { id: 'see', label: 'See what you hold about me' },
  { id: 'delete', label: 'Delete it' },
  { id: 'correct', label: 'Correct it' },
  { id: 'leave', label: 'Take me off a list' },
] as const

export type RequestKind = (typeof requestKinds)[number]['id']

/**
 * The data areas: each place where we hold data about a visitor. `list` marks the ones a
 * visitor can leave. Site analytics and app reports hold no email address: only the
 * analytics id and the telemetry id find them.
 */
export const dataAreas = [
  { id: 'analytics', label: 'Site analytics', list: false },
  { id: 'app', label: 'App reports', list: false },
  { id: 'waitlist', label: 'The Pro waitlist', list: true },
  { id: 'beta', label: 'The beta list', list: true },
  { id: 'messages', label: 'Messages from the contact form', list: false },
] as const

export type DataAreaId = (typeof dataAreas)[number]['id']

export interface DataRequest {
  /** The analytics id from the visitor's browser, when the request covers site analytics. */
  analyticsId: string
  areas: DataAreaId[]
  kind: RequestKind
  /** The id from the app's telemetry-id file, when the request covers app reports. */
  telemetryId: string
}

export const isRequestKind = (value: unknown): value is RequestKind =>
  requestKinds.some((kind) => kind.id === value)

/** The data areas a request of this kind can name: leaving a list names only the lists. */
export const areasFor = (kind: RequestKind | null) =>
  dataAreas.filter((area) => kind !== 'leave' || area.list)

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
    to: { kind: 'linear', label: 'Bug', team: 'app' },
    platform: true,
    name: false,
    company: false,
    email: 'optional',
  },
  {
    id: 'feature',
    label: 'Suggest a feature',
    hint: 'An idea for what Arakun should do next.',
    to: { kind: 'linear', label: 'Feature', team: 'app' },
    platform: false,
    name: false,
    company: false,
    email: 'optional',
  },
  {
    id: 'docs',
    label: 'Something wrong in the docs',
    hint: 'A mistake, a gap or a step that does not work on this page.',
    to: { kind: 'linear', label: 'Bug', team: 'website' },
    listed: false,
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
    hint: 'See, delete or correct what we hold about you, or leave a list.',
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
  /** False for a topic the list leaves out, because only the docs link to it. */
  listed?: false
  platform: boolean
  name: boolean
  company: boolean
  email: 'required' | 'optional'
}[]

export type Topic = (typeof topics)[number]
export type TopicId = Topic['id']

/** The topics the form lists to pick from. */
export const listedTopics = topics.filter((topic) => !('listed' in topic))

/** A topic a link to the contact page may open: one the list shows. */
export const isListedTopicId = (value: unknown): value is TopicId =>
  listedTopics.some((topic) => topic.id === value)

/**
 * What a link to the contact page may set: /contact?topic=sales, or
 * /contact?topic=founder&to=rik-visser for one founder. The docs link each page to
 * /contact?topic=docs&page=/docs/install: that topic asks about one page, so it opens only
 * with a page. Anything else is dropped. Each key is set, even to undefined: a key left out
 * keeps the raw value the root route already read from the address.
 */
export function contactSearchOf(search: Record<string, unknown>): {
  page?: string
  to?: FounderId
  topic?: TopicId
  version?: string
} {
  const page = search.topic === 'docs' ? matching(search.page, DOCS_PAGE) : ''
  const listed = isListedTopicId(search.topic) ? search.topic : undefined
  return {
    topic: page ? 'docs' : listed,
    to: isFounderId(search.to) ? search.to : undefined,
    page: page || undefined,
    version: (listed === 'bug' && matching(search.version, VERSION)) || undefined,
  }
}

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
 * Every address the form sends to. The `CONTACT_EMAIL` binding in cloudflare.config.ts allows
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

/** The line every message ends on, so whoever reads it knows where it came from. */
export const SOURCE = 'Sent with the contact form on arakun.ai.'

/** The address messages come from. cloudflare.config.ts allows only this one as the sender. */
export const CONTACT_FROM = 'contact@arakun.ai'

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
// A path on the site's docs, made of the characters its slugs use.
const DOCS_PAGE = /^\/docs(?:\/[a-z\d][\w-]*)*\/?$/u
const VERSION = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/u

export const isEmail = (value: string) => value.length <= MAX_EMAIL && EMAIL.test(value)

/** What the visitor sees when a message is refused. The page shows these as they are. */
export const contactErrors = {
  topic: 'Pick what your message is about.',
  founder: 'Pick who to write to.',
  message: 'Write your message first.',
  long: `Keep your message under ${MAX_MESSAGE} characters.`,
  email: 'Enter a valid email address.',
  kind: 'Pick what you want us to do.',
  areas: 'Pick the data it is about.',
  lists: 'Pick the lists to leave.',
  id: 'That id does not look right. Copy it again from the file.',
  busy: 'Too many messages from your network. Wait a minute, then try again.',
  failed: 'We could not send your message.',
} as const

export interface ContactInput {
  company: string
  /** Lower case. Empty where it is optional and was left out. */
  email: string
  founder: FounderId | null
  /** The language of the page it was sent from. English when the form sent none. */
  language: SiteLanguage
  message: string
  name: string
  /** The docs page a docs report was sent from, such as /docs/crash-reports. Else empty. */
  page: string
  platform: PlatformId | null
  /** What a data request asks for. Null on every other topic. */
  request: DataRequest | null
  topic: TopicId
  /** The release a bug report is about, such as 0.35.0, when it came from the changelog. */
  version: string
  /** A field people never see. Bots fill it in. */
  website: string
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const oneLine = (value: string, max: number) => value.replace(SPACES, ' ').slice(0, max)

/** A data request says what it wants in its answers; only a correction needs words. */
export const messageRequired = (topic: TopicId | null, kind: RequestKind | null) =>
  topic !== 'privacy' || kind === 'correct'

/** The ids of the data areas a request of this kind can name. */
export const areaIdsFor = (kind: RequestKind | null): DataAreaId[] =>
  areasFor(kind).map((area) => area.id)

/** The message as the server takes it, or an error the page can show. */
export function parseContact(data: unknown): ContactInput {
  const input = (data ?? {}) as Record<string, unknown>
  if (!isTopicId(input.topic)) {
    throw new InputError(contactErrors.topic)
  }
  const topic = topicOf(input.topic)
  const founder = topic.to === 'founder' ? input.founder : null
  if (topic.to === 'founder' && !isFounderId(founder)) {
    throw new InputError(contactErrors.founder)
  }
  const request = topic.id === 'privacy' ? parseRequest(input) : null
  const message = text(input.message)
  if (!message && messageRequired(topic.id, request?.kind ?? null)) {
    throw new InputError(contactErrors.message)
  }
  if (message.length > MAX_MESSAGE) {
    throw new InputError(contactErrors.long)
  }
  const email = text(input.email).toLowerCase()
  if ((email || topic.email === 'required') && !isEmail(email)) {
    throw new InputError(contactErrors.email)
  }
  const platform =
    topic.platform && platforms.some((p) => p.id === input.platform)
      ? (input.platform as PlatformId)
      : null
  return {
    topic: topic.id,
    founder: isFounderId(founder) ? founder : null,
    language: languageOf(input.language),
    message,
    email,
    name: topic.name ? oneLine(text(input.name), MAX_NAME) : '',
    company: topic.company ? oneLine(text(input.company), MAX_NAME) : '',
    platform,
    request,
    page: topic.id === 'docs' ? matching(input.page, DOCS_PAGE) : '',
    version: topic.id === 'bug' ? matching(input.version, VERSION) : '',
    website: text(input.website),
  }
}

/** A site language, or English: never a refusal, so the message still reaches us. */
const languageOf = (value: unknown): SiteLanguage =>
  typeof value === 'string' && isSiteLanguage(value) ? value : sourceLanguage

/** The value when it has the shape, or empty: a page or a version is never worth a refusal. */
function matching(value: unknown, shape: RegExp): string {
  const given = text(value)
  return shape.test(given) ? given : ''
}

function parseRequest(input: Record<string, unknown>): DataRequest {
  const { kind } = input
  if (!isRequestKind(kind)) {
    throw new InputError(contactErrors.kind)
  }
  const allowed: string[] = areaIdsFor(kind)
  const picked = Array.isArray(input.areas) ? input.areas : []
  if (picked.length === 0 || !picked.every((area) => allowed.includes(area))) {
    throw new InputError(contactErrors.areas)
  }
  const areas = dataAreas.map((area) => area.id).filter((id) => picked.includes(id))
  return {
    kind,
    areas,
    analyticsId: areas.includes('analytics') ? idOf(input.analyticsId) : '',
    telemetryId: areas.includes('app') ? idOf(input.telemetryId) : '',
  }
}

// PostHog's ids and the app's telemetry id are UUIDs; this lets any short run of safe
// characters through, so nothing that reads as a mail header gets in.
const ID = /^[\w-]{1,100}$/u

/** An analytics id or a telemetry id has this shape. */
export const isDataId = (value: string) => ID.test(value)

/** An id as given, or empty when left out. */
function idOf(value: unknown): string {
  const id = text(value)
  if (id && !isDataId(id)) {
    throw new InputError(contactErrors.id)
  }
  return id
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

/** How the email opens, after "… from <name>". */
function subjectOf(input: ContactInput) {
  if (input.request) {
    return `Data request (${input.request.kind})`
  }
  if (input.topic === 'sales') {
    return 'Sales question'
  }
  return input.founder ? `Message for ${founderOf(input.founder).name}` : 'Message'
}

/** An id's line: the id, why it is missing, or nothing when the request needs no such id. */
function idFact(request: DataRequest, area: DataAreaId, id: string): string {
  if (id || !request.areas.includes(area)) {
    return id
  }
  // The form sends the analytics id only when this browser accepted analytics.
  return area === 'analytics' ? 'none, this browser had not accepted analytics' : 'not given'
}

// In English, for the team: src/site-language.ts names each language in its own words.
const languageInEnglish: Record<SiteLanguage, string> = {
  en: 'English',
  nl: 'Dutch',
  es: 'Spanish',
}

/** The page's language when it is not English, so whoever answers can answer in it. */
const languageFact = (language: SiteLanguage) =>
  language === sourceLanguage ? '' : `${languageInEnglish[language]} (${language})`

/** What a data request asks, as lines for the person who handles it. */
function requestFacts(request: DataRequest | null): [string, string][] {
  if (!request) {
    return []
  }
  return [
    ['Request', requestKinds.find((kind) => kind.id === request.kind)?.label ?? request.kind],
    [
      'Data',
      request.areas.map((id) => dataAreas.find((area) => area.id === id)?.label ?? id).join(', '),
    ],
    // Anyone can send any id with their own address: check it before you send data out.
    ['Analytics id (not checked)', idFact(request, 'analytics', request.analyticsId)],
    ['Telemetry id (not checked)', idFact(request, 'app', request.telemetryId)],
  ]
}

/**
 * The email for a message that goes to one of our inboxes: the message, then the facts a
 * reader looks for, then how to answer. Plain text: it goes to our own inboxes, and the
 * visitor's words stay as they wrote them.
 */
export function mailOf(input: ContactInput): { subject: string; text: string } {
  const facts = [
    ['Topic', topicOf(input.topic).label],
    ...requestFacts(input.request),
    ['Name', input.name],
    ['Email', input.email],
    ['Company', input.company],
    ['Site language', languageFact(input.language)],
  ]
    .filter(([, value]) => value !== '')
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n')
  const message = input.message ? `${scrubKeys(input.message)}\n\n` : ''
  return {
    subject: `${subjectOf(input)} from ${input.name || input.email}`,
    text: `${message}---\n${facts}\n\n${SOURCE} Reply to this email to answer.\n`,
  }
}

/**
 * The facts under a message in the tracker or the support inbox: the system it runs on,
 * the release it is about and the docs page it was sent from, where the form has them.
 */
export function detailsOf(input: ContactInput): string {
  return [
    input.platform ? `Platform: ${platformLabel(input.platform)}` : '',
    input.version ? `Version: v${input.version}` : '',
    input.page ? `Page: ${site.url}${input.page}` : '',
    input.language === sourceLanguage ? '' : `Site language: ${languageFact(input.language)}`,
  ]
    .filter(Boolean)
    .map((line) => `${line}\n`)
    .join('')
}

/** The most PostHog takes in one ticket message or note. */
const SUPPORT_MAX = 5000

/**
 * A help ticket in PostHog Support. It starts as an email from our support address to
 * the visitor, so their reply lands on the same ticket (src/contact-delivery.ts).
 *
 * Anyone can type anyone's address into the form, so that email holds only our words:
 * none of theirs, not even the name. Their message goes in a note, which only the team
 * sees, with keys taken out.
 */
export function supportTicketOf(input: ContactInput): {
  subject: string
  message: string
  note: string
} {
  const facts = `${detailsOf(input)}${input.name ? `Name: ${input.name}\n` : ''}${SOURCE}`
  const room = SUPPORT_MAX - facts.length - 2
  const words = scrubKeys(input.message)
  const message = words.length > room ? `${words.slice(0, room - 1)}…` : words
  return {
    subject: 'Your question to Arakun',
    message: [
      'Hi,',
      'Thanks for your question. It is in our support inbox, and we will answer in this email thread.',
      'To add anything, such as a screenshot, reply to this email.',
      'The Arakun team',
    ].join('\n\n'),
    note: `${message}\n\n${facts}`,
  }
}

import { InputError } from './input-error.ts'

/**
 * Communities we invite to try betas first. Each gets its own link, /beta/<code>,
 * shared only inside that community. The repository is public, so it holds the SHA-256
 * of each code, never the code itself: the link can't be read from here, and a guess
 * gets the 404 page like any other missing page.
 *
 * To add a community: make a code with
 * `node -e "console.log(require('crypto').randomBytes(15).toString('base64url'))"`,
 * put its hash (`printf %s <code> | sha256sum`) below and share the link.
 */
export const betaInvites = {
  d006274abf3fca0434a75f922eff9859d0c6b3bdbfcdd348fc399b83a3158eb7: {
    id: 'posthog',
    name: 'PostHog',
  },
} as const satisfies Record<string, BetaCommunity>

export interface BetaCommunity {
  /** Stored on the PostHog person, so a cohort can pick out each community. */
  id: string
  /** Shown on the page: "Welcome, PostHog community". */
  name: string
}

/** Real codes are 20 characters; anything far longer is not worth hashing. */
const MAX_CODE = 64

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The community a code belongs to, or null for a code we never handed out. */
export async function findInvite(code: string): Promise<BetaCommunity | null> {
  if (!code || code.length > MAX_CODE) {
    return null
  }
  const hash = await sha256(code)
  return Object.hasOwn(betaInvites, hash) ? betaInvites[hash as keyof typeof betaInvites] : null
}

export const betaPlatforms = ['macOS', 'Linux', 'Windows'] as const
export type BetaPlatform = (typeof betaPlatforms)[number]

/** What a tester can try first. The Pro ones match the ids in src/waitlist.ts. */
export const betaTracks = [
  { id: 'app', name: 'Early app builds' },
  { id: 'cloud', name: 'Cloud machines' },
  { id: 'teams', name: 'Teams' },
  { id: 'linear', name: 'Linear delegation' },
] as const
export type BetaTrackId = (typeof betaTracks)[number]['id']

// Loose on purpose, like the waitlist: it only catches typos.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u
const MAX_EMAIL = 254
// GitHub's own rules: letters, digits and single hyphens, at most 39 characters.
const GITHUB = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/iu
const MAX_NOTE = 500
const AT = /^@/u

export interface BetaInput {
  code: string
  email: string
  github: string
  note: string
  platforms: BetaPlatform[]
  tracks: BetaTrackId[]
  /** A field people never see. Bots fill it in. */
  website: string
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const pick = <T extends string>(value: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((item): item is T => allowed.includes(item as T)))]
    : []

export function parseBetaInput(data: unknown): BetaInput {
  const input = (data ?? {}) as Record<string, unknown>
  const email = text(input.email).toLowerCase()
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) {
    throw new InputError('Enter a valid email address.')
  }
  const github = text(input.github).replace(AT, '')
  if (github && !GITHUB.test(github)) {
    throw new InputError('Enter your GitHub username, or leave it empty.')
  }
  const platforms = pick(input.platforms, betaPlatforms)
  if (platforms.length === 0) {
    throw new InputError('Enter at least one computer you would test on.')
  }
  return {
    code: text(input.code),
    email,
    github,
    platforms,
    tracks: pick(
      input.tracks,
      betaTracks.map((track) => track.id)
    ),
    note: text(input.note).slice(0, MAX_NOTE),
    website: typeof input.website === 'string' ? input.website : '',
  }
}

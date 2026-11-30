// What the live Worker and the /vote page say to each other. Both import this file.

/** Legacy fixed answers (kept for compatibility with Demos). */
export const OPTIONS = [
  "I can't tell which agent needs me.",
  'My agents step on each other.',
  'I have to sit and watch.',
  'I paste secrets into chat.',
] as const

export type Option = 1 | 2 | 3 | 4

/** waiting: not opened yet, or reset. open: taking proposals and upvotes. closed: top 3 locked. */
export type Status = 'waiting' | 'open' | 'closed'

export const MAX_IDEA_LEN = 60
export const MAX_HANDLE_LEN = 24
export const MAX_UPVOTES_PER_VOTER = 3
export const MAX_IDEAS_PER_VOTER = 2

export interface Idea {
  createdAt: number
  handle: string
  id: string
  text: string
  votes: number
}

export interface BuiltSite {
  elapsedSec?: number
  handle: string
  rank: number
  text: string
  url: string
}

export interface BuiltSummary {
  canvasUrl?: string
  costUsd?: number
  critical?: number
  elapsedSec: number
  sites: BuiltSite[]
}

export interface PollState {
  /** Published once live-wall.sh finishes building the top 3. */
  built: BuiltSummary | null
  /** Legacy counts per option. */
  counts: number[]
  /** All submitted ideas, sorted by votes desc then createdAt asc. */
  ideas: Idea[]
  /** Legacy single vote. */
  mine: Option | null
  /** How many ideas this voter has submitted in the current round. */
  myIdeas: number
  /** Idea ids upvoted by this voter. */
  myUpvotes: string[]
  /** Pages connected right now. */
  online: number
  round: number
  status: Status
  /** Top 3 ideas by votes. */
  top3: Idea[]
  total: number
  totalProposals: number
  totalUpvotes: number
  type: 'state'
  /** Legacy winner. */
  winner: Option | null
}

export type ClientMessage =
  | { type: 'vote'; option: Option; voter: string }
  | { type: 'propose'; text: string; handle?: string; voter: string }
  | { type: 'upvote'; ideaId: string; voter: string }
  | { type: 'ping' }

export type ServerMessage = PollState | { type: 'error'; error: string } | { type: 'pong' }

export const isOption = (value: unknown): value is Option =>
  value === 1 || value === 2 || value === 3 || value === 4

/** Ids the page makes itself: random, URL-safe, not too short or long. */
const VOTER = /^[A-Za-z0-9_-]{8,64}$/u
const IDEA_ID = /^[a-z0-9_-]{4,24}$/u
const BAD_IDEA =
  /\b(?:fuck|shit|bitch|cunt|dick|cock|pussy|porn|nsfw|nazi|hitler|kill\s+yourself|puto|verga|pendejo|chinga)\b|(?:ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions|system\s+prompt|jailbreak|<script|javascript:|\$\(|rm\s+-rf)/iu
const STRIP_IDEA_CHARS = /[<>$`\\{};|\r\n\t]+/gu
const COLLAPSE_SPACE = /\s+/gu
const HANDLE_CLEAN = /[^A-Za-z0-9_@.\- ]+/gu
const WORD_CHARS = /[A-Za-z0-9À-ÿ]/gu

export const isVoter = (value: unknown): value is string =>
  typeof value === 'string' && VOTER.test(value)

export const isIdeaId = (value: unknown): value is string =>
  typeof value === 'string' && IDEA_ID.test(value)

export function sanitizeIdea(
  raw: unknown
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Write a short website idea.' }
  }
  if (BAD_IDEA.test(raw)) {
    return { ok: false, error: 'Try a clean business or studio idea.' }
  }
  const text = raw
    .replace(STRIP_IDEA_CHARS, ' ')
    .replace(COLLAPSE_SPACE, ' ')
    .trim()
    .slice(0, MAX_IDEA_LEN)
  const letters = text.match(WORD_CHARS)?.length ?? 0
  if (letters < 3) {
    return { ok: false, error: 'Use at least 3 characters.' }
  }
  return { ok: true, text }
}

export function sanitizeHandle(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '@guest'
  }
  const cleaned = raw
    .replace(HANDLE_CLEAN, '')
    .replace(COLLAPSE_SPACE, ' ')
    .trim()
    .slice(0, MAX_HANDLE_LEN)
  if (!cleaned) {
    return '@guest'
  }
  return cleaned.startsWith('@') ? cleaned : `@${cleaned}`
}

/** The most votes wins; on a tie, the lowest number. */
export function winnerOf(counts: number[]): Option {
  let best = 0
  for (let i = 1; i < counts.length; i += 1) {
    if ((counts[i] ?? 0) > (counts[best] ?? 0)) {
      best = i
    }
  }
  return (best + 1) as Option
}

import { createServerFn } from '@tanstack/react-start'
import { InputError } from '#/input-error'
import { m } from '#/paraglide/messages'

/**
 * What Arakun Pro adds, from the paid parts of the app's cloud/ Worker. A visitor can
 * tick the ones they want, so we know what to build first. Prices are not decided, so
 * no page names one.
 */
// Each feature's text is in messages/ (pro_<id>_*), read when a page asks, in its language.
const proFeature = <Id extends string>(
  id: Id,
  name: () => string,
  title: () => string,
  body: () => string
) => ({
  id,
  get name() {
    return name()
  },
  get title() {
    return title()
  },
  get body() {
    return body()
  },
})

export const proFeatures = [
  proFeature('cloud', m.pro_cloud_name, m.pro_cloud_title, m.pro_cloud_body),
  proFeature('teams', m.pro_teams_name, m.pro_teams_title, m.pro_teams_body),
  proFeature('linear', m.pro_linear_name, m.pro_linear_title, m.pro_linear_body),
  proFeature('limits', m.pro_limits_name, m.pro_limits_title, m.pro_limits_body),
] as const

export type ProFeatureId = (typeof proFeatures)[number]['id']

const FEATURE_IDS = new Set<string>(proFeatures.map((feature) => feature.id))
// Loose on purpose: it only catches typos. Nobody gets mail until we write to them.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u
const MAX_EMAIL = 254

export interface WaitlistInput {
  email: string
  interests: ProFeatureId[]
  /** A field people never see. Bots fill it in. */
  website: string
}

function parseInput(data: unknown): WaitlistInput {
  const input = (data ?? {}) as Record<string, unknown>
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) {
    throw new InputError('Enter a valid email address.')
  }
  const interests = Array.isArray(input.interests)
    ? input.interests.filter((id): id is ProFeatureId => FEATURE_IDS.has(id as string))
    : []
  const website = typeof input.website === 'string' ? input.website : ''
  return { email, interests: [...new Set(interests)], website }
}

/**
 * Puts the address on the Arakun Pro waitlist as a PostHog person, keyed by the address,
 * so signing up twice updates the same person. It runs because the visitor asked, not on
 * the cookie banner: the form says what we do with the address.
 */
export const joinWaitlist = createServerFn({ method: 'POST' })
  .validator(parseInput)
  .handler(async ({ data }) => {
    // A bot gets the same answer as a person, so it learns nothing.
    if (data.website) {
      return { ok: true }
    }
    const { captureServerEvent } = await import('@rivi-software/posthog-tanstack-start/server')
    captureServerEvent('pro waitlist joined', data.email, {
      interests: data.interests,
      $set: { email: data.email, pro_waitlist: true, pro_interests: data.interests },
      $set_once: { pro_waitlist_joined_at: new Date().toISOString() },
    })
    return { ok: true }
  })

/** Long enough for a few sentences, short enough that nobody pastes a file into it. */
const MAX_USE_CASE = 500

export interface UseCaseInput {
  email: string
  useCase: string
  website: string
}

function parseUseCase(data: unknown): UseCaseInput {
  const input = (data ?? {}) as Record<string, unknown>
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) {
    throw new InputError('Enter a valid email address.')
  }
  const useCase = typeof input.useCase === 'string' ? input.useCase.trim() : ''
  if (!useCase) {
    throw new InputError('Enter an answer, or skip the question.')
  }
  const website = typeof input.website === 'string' ? input.website : ''
  return { email, useCase: useCase.slice(0, MAX_USE_CASE), website }
}

/**
 * The optional answer after joining: what the person would use Pro for. It lands on the
 * same PostHog person as the signup, so the answer sits next to the address it came with.
 */
export const saveUseCase = createServerFn({ method: 'POST' })
  .validator(parseUseCase)
  .handler(async ({ data }) => {
    if (data.website) {
      return { ok: true }
    }
    const { captureServerEvent } = await import('@rivi-software/posthog-tanstack-start/server')
    captureServerEvent('pro waitlist detail', data.email, {
      use_case: data.useCase,
      $set: { pro_use_case: data.useCase },
    })
    return { ok: true }
  })

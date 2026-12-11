import { createServerFn } from '@tanstack/react-start'
import { findInvite, parseBetaInput } from '#/beta-invites'
import { InputError } from '#/input-error'

/**
 * Puts a community member on the beta list as a PostHog person, keyed by the address,
 * like the Pro waitlist. The server checks the code again, so only the people who have
 * the link land in the community's cohort.
 */
export const joinBeta = createServerFn({ method: 'POST' })
  .validator(parseBetaInput)
  .handler(async ({ data }) => {
    // A bot gets the same answer as a person, so it learns nothing.
    if (data.website) {
      return { ok: true }
    }
    const community = await findInvite(data.code)
    if (!community) {
      throw new InputError('This invite link does not work anymore.')
    }
    const { captureServerEvent } = await import('@rivi-software/posthog-tanstack-start/server')
    captureServerEvent('beta signup', data.email, {
      community: community.id,
      platforms: data.platforms,
      tracks: data.tracks,
      $set: {
        email: data.email,
        beta_tester: true,
        beta_community: community.id,
        beta_platforms: data.platforms,
        beta_tracks: data.tracks,
        ...(data.github ? { github_username: data.github } : {}),
        ...(data.note ? { beta_note: data.note } : {}),
      },
      $set_once: { beta_joined_at: new Date().toISOString() },
    })
    return { ok: true }
  })

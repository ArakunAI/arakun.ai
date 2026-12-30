import { actions } from 'astro:actions'
import type { BetaInput } from '#/beta-invites'
import type { UseCaseInput, WaitlistInput } from '#/waitlist'

// The forms' calls to the server (src/actions/index.ts), for the browser. Each throws an
// Error with the server's message when the server turns the answer down or fails; the
// form matches that message to a text in the page's language.

async function sent(call: Promise<{ error?: { message: string } }>): Promise<void> {
  const { error } = await call
  if (error) {
    throw new Error(error.message)
  }
}

/** The form's draft as it is; the server checks every field (parseContact in src/contact.ts). */
export const sendContact = (input: Record<string, unknown>) => sent(actions.sendContact(input))
export const joinWaitlist = (input: WaitlistInput) => sent(actions.joinWaitlist(input))
export const saveUseCase = (input: UseCaseInput) => sent(actions.saveUseCase(input))
export const joinBeta = (input: BetaInput) => sent(actions.joinBeta(input))

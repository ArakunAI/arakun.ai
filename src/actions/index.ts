import type { ActionAPIContext } from 'astro:actions'
import { ActionError, defineAction } from 'astro:actions'
import { captureServerException } from '@rivi-software/posthog-tanstack-start/server'
import { joinBeta } from '#/beta'
import { parseBetaInput } from '#/beta-invites'
import { contactErrors, parseContact } from '#/contact'
import { InputError } from '#/input-error'
import { joinWaitlist, parseUseCase, parseWaitlist, saveUseCase } from '#/waitlist'

// What the forms post to. Each runs because the visitor pressed its button, not on the
// cookie banner: the form says where the answer goes, and /privacy says what it holds.
// The forms call them through src/form-actions.ts.

/** Errors the contact form explains in the page's language, by their English text. */
const explained = new Set<string>(Object.values(contactErrors))

/**
 * An action for a form: `parse` checks what was posted, `run` does the work. The form
 * shows the message of an answer the server turns down (InputError), which is the
 * visitor's typo, not a fault, so it doesn't reach PostHog. Any other error does, and the
 * form gets its message only when it is one the form explains.
 */
const formAction = <Input>(
  parse: (data: unknown) => Input,
  run: (input: Input, context: ActionAPIContext) => Promise<void>
) =>
  defineAction({
    handler: async (data: unknown, context) => {
      try {
        await run(parse(data), context)
        return { ok: true }
      } catch (error) {
        if (error instanceof InputError) {
          // biome-ignore lint/style/useErrorCause: ActionError takes no cause; the form needs only the message.
          throw new ActionError({ code: 'BAD_REQUEST', message: error.message })
        }
        captureServerException(error, { request: context.request })
        if (error instanceof Error && explained.has(error.message)) {
          // biome-ignore lint/style/useErrorCause: ActionError takes no cause, and PostHog has the error.
          throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
        }
        throw error
      }
    },
  })

export const server = {
  /** Sends a message from the contact form where its topic says (src/contact.ts). */
  sendContact: formAction(parseContact, async (input, { request }) => {
    // A bot gets the same answer as a person, so it learns nothing.
    if (input.website) {
      return
    }
    const { deliver } = await import('#/contact-delivery')
    await deliver(input, request)
  }),
  joinWaitlist: formAction(parseWaitlist, async (input) => joinWaitlist(input)),
  saveUseCase: formAction(parseUseCase, async (input) => saveUseCase(input)),
  joinBeta: formAction(parseBetaInput, joinBeta),
}

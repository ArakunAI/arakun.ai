import { createServerFn } from '@tanstack/react-start'
import { parseContact } from '#/contact'

/**
 * Sends a message from the contact form where its topic says (src/contact.ts). It runs
 * because the visitor pressed Send, not on the cookie banner: the form says where the
 * message goes, and the privacy page says what it holds.
 */
export const sendContact = createServerFn({ method: 'POST' })
  .validator(parseContact)
  .handler(async ({ data }) => {
    // A bot gets the same answer as a person, so it learns nothing.
    if (data.website) {
      return { ok: true }
    }
    const { deliver } = await import('#/contact-delivery')
    await deliver(data)
    return { ok: true }
  })

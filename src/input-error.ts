/**
 * A form answer the server turns down, such as an email address without an @. The
 * visitor sees the message and fixes it; it is not a fault, so PostHog doesn't get it
 * (src/actions/index.ts).
 */
export class InputError extends Error {
  name = 'InputError'
}

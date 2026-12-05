import { env } from 'cloudflare:workers'
import { createServerOnlyFn } from '@tanstack/react-start'
import type { SupportConfig } from '#/support-chat'

/** SUPSYS_URL is set where our own support system runs; a Worker without it has none. */
const config = env as { SUPSYS_URL?: string }

/**
 * The chat's settings are Worker vars (wrangler.jsonc), read during SSR like PostHog's and
 * handed to the browser by the router. Our own support system when the Worker names it,
 * else PostHog Support. Null turns the chat off, as on a preview Worker.
 */
export const getSupportConfig = createServerOnlyFn((): SupportConfig | null => {
  if (config.SUPSYS_URL) {
    return { kind: 'supsys', url: config.SUPSYS_URL }
  }
  const host = env.POSTHOG_HOST
  const token = env.POSTHOG_SUPPORT_TOKEN
  return host && token ? { kind: 'posthog', host, token } : null
})

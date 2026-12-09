import { env } from 'cloudflare:workers'
import { createServerOnlyFn } from '@tanstack/react-start'
import type { SupportConfig } from '#/support-chat'

/**
 * The chat's settings are Worker vars (cloudflare.config.ts), read during SSR like PostHog's and
 * handed to the browser by the router. Our own support system when the Worker names it,
 * else PostHog Support. Null turns the chat off, as on a preview Worker.
 */
export const getSupportConfig = createServerOnlyFn((): SupportConfig | null => {
  if (env.SUPSYS_URL) {
    return { kind: 'supsys', url: env.SUPSYS_URL }
  }
  const host = env.POSTHOG_HOST
  const token = env.POSTHOG_SUPPORT_TOKEN
  return host && token ? { kind: 'posthog', host, token } : null
})

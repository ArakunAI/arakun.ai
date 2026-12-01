import { env } from 'cloudflare:workers'
import { createServerOnlyFn } from '@tanstack/react-start'
import type { SupportConfig } from '#/support-chat'

/**
 * The chat's settings are Worker vars (wrangler.jsonc), read during SSR like PostHog's and
 * handed to the browser by the router. Null turns the chat off, as on a preview Worker.
 */
export const getSupportConfig = createServerOnlyFn((): SupportConfig | null => {
  const host = env.POSTHOG_HOST
  const token = env.POSTHOG_SUPPORT_TOKEN
  return host && token ? { host, token } : null
})

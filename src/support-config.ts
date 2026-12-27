import { env } from 'cloudflare:workers'
import { createServerOnlyFn } from '@tanstack/react-start'

/**
 * The origin of our support system (Supsys), a Worker var (cloudflare.config.ts) that the
 * router hands to the browser for /help/tickets. Null where the Worker names none.
 */
export const getSupportUrl = createServerOnlyFn((): string | null => env.SUPSYS_URL || null)

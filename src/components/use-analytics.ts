import { withPostHog } from '@rivi-software/posthog-tanstack-start/browser'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { analyticsStatus, onAnalyticsChange, track } from '#/analytics'

type Status = ReturnType<typeof analyticsStatus>

const SERVER_STATUS: Status = { available: false, consent: 'unset', showBanner: false }
let status = SERVER_STATUS

// useSyncExternalStore needs the same object until something changes.
function currentStatus(): Status {
  const next = analyticsStatus()
  if (
    next.available !== status.available ||
    next.consent !== status.consent ||
    next.showBanner !== status.showBanner
  ) {
    status = next
  }
  return status
}

/** The visitor's answer to the cookie banner, for a component in an island. */
export const useAnalytics = () =>
  useSyncExternalStore(onAnalyticsChange, currentStatus, () => SERVER_STATUS)

/**
 * Sends "post read" once when the end of the article comes into view, so we see how many
 * readers finish a post, not just open it. `slug` names the post.
 */
export function usePostRead(slug: string, end: { current: Element | null }) {
  useEffect(() => {
    const el = end.current
    if (!(el && 'IntersectionObserver' in window)) {
      return
    }
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        track('post read', { post: slug })
        seen.disconnect()
      }
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [slug, end])
}

/**
 * The analytics id PostHog keeps in this browser's cookie, for a data request about site
 * analytics. Null until the visitor accepted analytics and PostHog runs: without it, no
 * site analytics can be tied to them.
 */
export function useAnalyticsId(): string | null {
  const { consent } = useAnalytics()
  const [id, setId] = useState<string | null>(null)
  useEffect(() => {
    if (consent !== 'granted') {
      setId(null)
      return
    }
    let live = true
    withPostHog((posthog) => {
      if (live) {
        setId(posthog.get_distinct_id() || null)
      }
    })
    return () => {
      live = false
    }
  }, [consent])
  return id
}

import type { PostHogBrowserConfig } from '@rivi-software/posthog-tanstack-start/browser'
import { initPostHog, withPostHog } from '@rivi-software/posthog-tanstack-start/browser'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { currentLanguage } from '#/i18n'

/**
 * PostHog runs only after the visitor accepts the cookie banner. Until then posthog-js
 * is not even loaded, so nothing is stored or sent from the browser. The choice itself
 * is kept in localStorage, like the theme.
 */

export type Consent = 'granted' | 'denied' | 'unset'

const KEY = 'analytics-consent'

interface State {
  /** PostHog's settings from the Worker; null until the router hydrates, or when PostHog is off. */
  config: PostHogBrowserConfig | null
  consent: Consent
  /** The banner was opened again from the footer. */
  reopened: boolean
}

let state: State = { config: null, consent: 'unset', reopened: false }
const listeners = new Set<() => void>()

function update(next: Partial<State>) {
  state = { ...state, ...next }
  for (const listener of listeners) {
    listener()
  }
}

function readConsent(): Consent {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'granted' || value === 'denied' ? value : 'unset'
  } catch {
    return 'unset'
  }
}

function saveConsent(consent: Consent) {
  try {
    localStorage.setItem(KEY, consent)
  } catch {
    // Storage blocked: the choice holds for this page only.
  }
}

// A dev server sends to the same PostHog project as the site.
const LOCAL = /^(?:localhost|127\.0\.0\.1|\[::1\]|.+\.localhost)$/u

function start() {
  // Its clicks would count as visitors'. The banner still works there; nothing loads.
  if (LOCAL.test(location.hostname)) {
    return
  }
  initPostHog(state.config, {
    // Opting out also deletes PostHog's cookie and storage, and keeps them off.
    opt_out_persistence_by_default: true,
    // The site never identifies visitors, so no person profiles.
    person_profiles: 'identified_only',
    // No session recording, whatever the project settings say. Autocapture stays on for
    // clicks; it never reads what is typed into a field.
    disable_session_recording: true,
    // POSTHOG_HOST is our proxy (cloudflare.config.ts), so links into PostHog, such as the
    // toolbar's, need the app's own host.
    ui_host: 'https://us.posthog.com',
    // The site uses no feature flags, so it skips the request that fetches them.
    advanced_disable_flags: true,
    // Consent can be withdrawn in another tab while posthog-js is still loading here.
    // Every event checks the answer as it leaves, so none slips out in between.
    // site_language tells Dutch visits from English ones, on every event.
    before_send: (event) =>
      state.consent === 'granted' && event
        ? { ...event, properties: { ...event.properties, site_language: currentLanguage() } }
        : null,
  })
  withPostHog((posthog) => {
    // Withdrawn while the SDK loaded: stop now, before the opt-in below can send anything.
    if (state.consent !== 'granted') {
      posthog.opt_out_capturing()
    }
    // A visitor who declined and then accepts on the same page: posthog-js remembers the opt-out.
    else if (posthog.has_opted_out_capturing()) {
      posthog.opt_in_capturing()
    }
  })
}

/** Called once in the browser, from the router's hydrate. */
export function setupAnalytics(config: PostHogBrowserConfig | null) {
  update({ config, consent: readConsent() })
  if (state.consent === 'granted') {
    start()
  }
  // A choice made in another tab of the site applies here too, so a "No thanks" there
  // stops PostHog in a tab that accepted earlier.
  addEventListener('storage', (event) => {
    if (event.key !== KEY && event.key !== null) {
      return
    }
    const consent = readConsent()
    if (consent === state.consent) {
      return
    }
    update({ consent, reopened: false })
    if (consent === 'granted') {
      start()
    } else {
      stop()
    }
  })
}

// Only does something when PostHog runs in this tab: it stops and deletes its cookie and storage.
function stop() {
  withPostHog((posthog) => posthog.opt_out_capturing())
}

/** Sends an event only when the visitor said yes; otherwise nothing leaves the browser. */
export function captureEvent(name: string, properties: Record<string, unknown>) {
  if (state.consent !== 'granted') {
    return
  }
  withPostHog((posthog) => posthog.capture(name, properties))
}

export function acceptAnalytics() {
  saveConsent('granted')
  update({ consent: 'granted', reopened: false })
  start()
}

export function declineAnalytics() {
  saveConsent('denied')
  update({ consent: 'denied', reopened: false })
  stop()
}

export function reopenConsent() {
  update({ reopened: true })
}

/**
 * Events the site names itself. Autocapture already sees these clicks, but a name keeps
 * the numbers steady when the markup changes in a redesign. Some are counted by the
 * server, so they count every visitor, not only those who accepted analytics:
 * - "download started" and "install script fetched" (`src/download-counts.ts`)
 * - "pro waitlist joined" (`src/waitlist.ts`); "waitlist joined" here ties a signup to
 *   the visit, for those who accepted analytics.
 */
export type SiteEvent =
  | 'install command copied'
  | 'download link saved'
  | 'section viewed'
  | 'post read'
  | 'waitlist joined'
  | 'faq opened'
  | 'worktree scene completed'
  | 'changelog link copied'
  | 'changelog filter used'
  // The docs' ⌘K dialog. Never with what was typed: the privacy page says we don't keep it.
  | 'docs searched'
  | 'docs search empty'
  | 'docs question asked'
  // The support chat's assistant, never with what was asked.
  | 'chat question asked'
  | 'chat handed to a person'
  // The contact form: which topic, never what was written.
  | 'contact topic chosen'
  | 'contact sent'
  | 'contact inline opened'

/** Sends an event, only after the visitor accepted analytics. */
export function track(event: SiteEvent, properties: Record<string, string | null> = {}) {
  if (state.consent !== 'granted') {
    return
  }
  withPostHog((posthog) => posthog.capture(event, properties))
}

/** The `data-section` name of the page part an element is in, so events say where. */
export function sectionOf(el: Element): string | null {
  return el.closest('[data-section]')?.getAttribute('data-section') ?? null
}

/**
 * Sends "section viewed" once each time a `data-section` is put on the page and crosses
 * the middle of the window. That shows how far visitors read, which scroll depth alone
 * can't tie to what is on the page.
 *
 * It watches the page for sections as they appear, instead of looking for them when the
 * address changes: a page change runs in a view transition, so the old page is still
 * there when the address changes. Looking then counted the old page's sections for the
 * new one, and never saw the new one's.
 */
export function useSectionViews() {
  useEffect(() => {
    if (!('IntersectionObserver' in window && 'MutationObserver' in window)) {
      return
    }
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // Before consent nothing is sent, so the section stays watched and counts on a
          // later view once the visitor accepts.
          if (!entry.isIntersecting || state.consent !== 'granted') {
            continue
          }
          track('section viewed', { section: entry.target.getAttribute('data-section') })
          seen.unobserve(entry.target)
        }
      },
      // A line across the middle of the window: tall and short sections count alike.
      { rootMargin: '-50% 0px -50% 0px' }
    )
    const sectionsIn = (node: Node): Element[] =>
      node instanceof Element
        ? [
            ...(node.matches('[data-section]') ? [node] : []),
            ...node.querySelectorAll('[data-section]'),
          ]
        : []
    for (const el of sectionsIn(document.body)) {
      seen.observe(el)
    }
    const changes = new MutationObserver((records) => {
      for (const record of records) {
        for (const el of [...record.addedNodes].flatMap(sectionsIn)) {
          seen.observe(el)
        }
        // A section that left the page can't be read any more.
        for (const el of [...record.removedNodes].flatMap(sectionsIn)) {
          seen.unobserve(el)
        }
      }
    })
    changes.observe(document.body, { childList: true, subtree: true })
    return () => {
      seen.disconnect()
      changes.disconnect()
    }
  }, [])
}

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
      // Like "section viewed": before consent it keeps watching, so it can count later.
      if (entries.some((entry) => entry.isIntersecting) && state.consent === 'granted') {
        track('post read', { post: slug })
        seen.disconnect()
      }
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [slug, end])
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const SERVER_STATE: State = { config: null, consent: 'unset', reopened: false }

export function useAnalytics() {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE
  )
  return {
    /** PostHog is configured, so there is something to consent to. */
    available: current.config !== null,
    consent: current.consent,
    showBanner: current.config !== null && (current.consent === 'unset' || current.reopened),
  }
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

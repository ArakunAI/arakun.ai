// What the header, the footer and the cookie banner do in the browser. It is one small
// script on every page, so a page with nothing else that moves loads no React.
import {
  acceptAnalytics,
  analyticsStatus,
  declineAnalytics,
  onAnalyticsChange,
  reopenConsent,
  setupAnalytics,
  watchSectionViews,
} from '#/analytics'
import { HERO_EVENT } from '#/components/hero-event'
import { rememberLanguage } from '#/i18n'
import { siteData } from '#/site-data'
import { isSiteLanguage } from '#/site-language'

/** Switches between dark and light and remembers the choice. The icon follows through CSS. */
function themeToggle() {
  document.querySelector('[data-theme-toggle]')?.addEventListener('click', () => {
    const root = document.documentElement
    const next = root.dataset.theme === 'light' ? 'dark' : 'light'
    const apply = () => {
      root.dataset.theme = next
    }
    try {
      localStorage.setItem('theme', next)
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    // Cross-fade the whole page where the browser can; otherwise switch at once.
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(apply)
    } else {
      apply()
    }
  })
}

/** The full-screen menu on narrow screens. */
function mobileMenu(bar: HTMLElement) {
  const button = bar.querySelector<HTMLButtonElement>('[data-menu-button]')
  const menu = document.querySelector<HTMLElement>('#site-menu')
  if (!(button && menu)) {
    return
  }
  // Turning a tablet sideways can bring back the full bar, which has no menu button.
  const wide = matchMedia('(min-width: 641px)')
  const isOpen = () => bar.dataset.menu === 'true'
  const set = (open: boolean) => {
    bar.dataset.menu = String(open)
    menu.dataset.open = String(open)
    menu.inert = !open
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute(
      'aria-label',
      (open ? button.dataset.labelClose : button.dataset.labelOpen) ?? ''
    )
    // The menu covers the page, so the page must not take focus or clicks behind it.
    for (const el of document.querySelectorAll<HTMLElement>('main, .sf')) {
      el.inert = open
    }
  }
  button.addEventListener('click', () => set(!isOpen()))
  // A link to the page you are on loads nothing, so it closes the menu itself.
  menu.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      set(false)
    }
  })
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) {
      set(false)
      button.focus()
    }
  })
  wide.addEventListener('change', () => wide.matches && isOpen() && set(false))
  // The browser's back button can bring the page back as it was left, with the menu open.
  addEventListener('pageshow', (event) => event.persisted && set(false))
}

/**
 * One amber button per view: the bar's Download is amber only while no amber button of
 * the page is on screen. It watches each one, and looks again when the page's content
 * changes, as when an island renders.
 */
function amberButton(bar: HTMLElement) {
  const download = bar.querySelector<HTMLElement>('[data-nav-download]')
  const main = document.querySelector('main')
  if (!(download && main && 'IntersectionObserver' in window)) {
    return
  }
  const setInView = (inView: boolean) => {
    download.dataset.tone = inView ? 'ghost' : 'primary'
  }
  const visible = new Set<Element>()
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.add(entry.target)
        } else {
          visible.delete(entry.target)
        }
      }
      setInView(visible.size > 0)
    },
    // Behind the top bar counts as gone.
    { rootMargin: '-72px 0px 0px 0px' }
  )
  let frame = 0
  const watch = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      seen.disconnect()
      visible.clear()
      const buttons = main.querySelectorAll(".btn[data-tone='primary']")
      for (const button of buttons) {
        seen.observe(button)
      }
      if (buttons.length === 0) {
        setInView(false)
      }
    })
  }
  watch()
  new MutationObserver(watch).observe(main, { childList: true, subtree: true })
}

function siteNav() {
  const bar = document.querySelector<HTMLElement>('.sn')
  if (!bar) {
    return
  }
  // The hero's raccoon reports itself; the small one in the bar steps out while it shows.
  addEventListener(HERO_EVENT, (event) => {
    bar.dataset.hero = String((event as CustomEvent<boolean>).detail)
  })
  themeToggle()
  mobileMenu(bar)
  amberButton(bar)
}

function siteFooter() {
  // The Worker opens later visits in the language picked here (src/language-choice.ts).
  for (const link of document.querySelectorAll<HTMLElement>('.langs [data-language]')) {
    link.addEventListener('click', () => {
      const language = link.dataset.language ?? ''
      if (isSiteLanguage(language)) {
        rememberLanguage(language)
      }
    })
  }
  document.querySelector('[data-cookie-settings]')?.addEventListener('click', reopenConsent)
}

/** Puts the cookie banner on the page while the visitor has an answer to give. */
function consentBanner() {
  const template = document.querySelector<HTMLTemplateElement>('#consent-banner')
  if (!template) {
    return
  }
  let banner: Element | null = null
  const show = () => {
    const { showBanner } = analyticsStatus()
    if (showBanner && !banner) {
      banner = template.content.firstElementChild?.cloneNode(true) as Element | null
      if (!banner) {
        return
      }
      banner.querySelector("[data-consent='granted']")?.addEventListener('click', acceptAnalytics)
      banner.querySelector("[data-consent='denied']")?.addEventListener('click', declineAnalytics)
      template.insertAdjacentElement('afterend', banner)
    } else if (!showBanner && banner) {
      banner.remove()
      banner = null
    }
  }
  onAnalyticsChange(show)
  show()
}

// The support chat is gone, but it kept a visitor's name and email in their browser.
function forgetSupportChat() {
  try {
    localStorage.removeItem('support-chat')
    localStorage.removeItem('support-chat-read')
  } catch {
    // Storage blocked: the chat could not keep anything either.
  }
}

siteNav()
siteFooter()
consentBanner()
setupAnalytics(siteData()?.posthog ?? null)
watchSectionViews()
forgetSupportChat()

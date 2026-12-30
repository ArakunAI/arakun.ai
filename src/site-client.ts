// What the header, the footer and the cookie banner do in the browser. It is one small
// script on every page, so a page with nothing else that moves loads no React.
import {
  acceptAnalytics,
  analyticsStatus,
  declineAnalytics,
  onAnalyticsChange,
  reopenConsent,
  sectionOf,
  setupAnalytics,
  track,
  watchSectionViews,
} from '#/analytics'
import { celebrate } from '#/components/celebrate-context'
import { HERO_EVENT } from '#/components/hero-event'
import { currentLanguage, rememberLanguage } from '#/i18n'
import { reveal } from '#/reveal'
import { siteData } from '#/site-data'
import { intlLocales, isSiteLanguage } from '#/site-language'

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

/** The language links: the footer's switcher, and the privacy page's link to the English text. */
function languageLinks() {
  // The Worker opens later visits in the language picked here (src/language-choice.ts).
  for (const link of document.querySelectorAll<HTMLElement>('a[data-language]')) {
    link.addEventListener('click', () => {
      const language = link.dataset.language ?? ''
      if (isSiteLanguage(language)) {
        rememberLanguage(language)
      }
    })
  }
}

/** "Cookie settings" in the footer and in the privacy policy's text. */
function cookieSettings() {
  for (const button of document.querySelectorAll<HTMLElement>('[data-cookie-settings]')) {
    if (button.classList.contains('inline') && !analyticsStatus().available) {
      // No analytics on this deploy, so there is nothing to open: the policy names the link.
      button.replaceWith(`"${button.textContent}"`)
    } else {
      button.addEventListener('click', reopenConsent)
    }
  }
}

const closest = <T extends Element>(event: Event, selector: string) =>
  event.target instanceof Element ? event.target.closest<T>(selector) : null

const toastOf = (el: HTMLElement, tone: 'attention' | 'success') => ({
  text: el.dataset.toast ?? '',
  label: el.dataset.toastLabel ?? '',
  tone,
})

/** A download link: tells `/dl` which part of the page the click came from, so the server's count says so. */
function downloadClicked(link: HTMLAnchorElement) {
  const section = sectionOf(link)
  link.search = section ? `from=${section}` : ''
  if (link.dataset.toast) {
    celebrate(link, toastOf(link, 'attention'), 48)
  }
}

const copiedTimers = new WeakMap<Element, ReturnType<typeof setTimeout>>()

/** An install line: copies its command and says so for a moment. */
function copyInstall(line: HTMLButtonElement) {
  const section = sectionOf(line)
  const shell = line.dataset.shell ?? null
  // Counted only once the copy worked. The browser can refuse the clipboard; the
  // command is still on screen to copy by hand.
  navigator.clipboard
    ?.writeText(line.dataset.command ?? '')
    .then(() => track('install command copied', { shell, section }))
    .catch(() => undefined)
  const set = (copied: boolean) => {
    line.dataset.state = copied ? 'copied' : 'idle'
    line.setAttribute(
      'aria-label',
      (copied ? line.dataset.labelCopied : line.dataset.labelCopy) ?? ''
    )
  }
  set(true)
  clearTimeout(copiedTimers.get(line))
  copiedTimers.set(
    line,
    setTimeout(() => set(false), 2600)
  )
  celebrate(line, toastOf(line, 'success'), 24)
}

/** The button a phone gets instead of a download: shares or copies the download page's link. */
async function saveLink(button: HTMLButtonElement) {
  const url = button.dataset.shareUrl ?? ''
  const section = sectionOf(button)
  if (navigator.share) {
    try {
      await navigator.share({ title: button.dataset.shareTitle, url })
      track('download link saved', { method: 'share', section })
    } catch {
      // The visitor closed the share sheet.
    }
    return
  }
  navigator.clipboard?.writeText(url).catch(() => {
    // The browser can refuse the clipboard; the download page is one tap away in the bar.
  })
  track('download link saved', { method: 'copy', section })
  celebrate(button, toastOf(button, 'success'), 24)
}

/**
 * The ways to get Arakun (`GetArakun`, `DownloadButton` and `InstallLine` in ui.tsx),
 * wherever they are on the page. One listener on the document, so the buttons work in
 * plain HTML and in an island alike.
 */
function getArakun() {
  document.addEventListener('click', (event) => {
    const link = closest<HTMLAnchorElement>(event, 'a[href^="/dl/"]')
    const line = closest<HTMLButtonElement>(event, 'button.il')
    const share = closest<HTMLButtonElement>(event, 'button[data-share-url]')
    if (link) {
      downloadClicked(link)
    } else if (line) {
      copyInstall(line)
    } else if (share) {
      saveLink(share)
    }
  })
  // One amber download per view: on the download page, the one for the visitor's system.
  const { platform } = document.documentElement.dataset
  for (const button of document.querySelectorAll<HTMLElement>('[data-prefer]')) {
    button.dataset.tone = button.dataset.prefer === platform ? 'primary' : 'secondary'
  }
}

/** Counts each question a visitor opens (`Questions` in ui.tsx). `toggle` does not bubble, so it is caught on the way down. */
function questions() {
  document.addEventListener(
    'toggle',
    (event) => {
      const details = event.target
      if (details instanceof HTMLDetailsElement && details.open && details.dataset.question) {
        track('faq opened', { question: details.dataset.question })
      }
    },
    true
  )
}

/** A capture of the app tilts toward the pointer (`AppShot` in ui.tsx). */
function tiltShots() {
  document.addEventListener('pointermove', (event) => {
    const shot = closest<HTMLElement>(event, '.shot')
    if (!shot) {
      return
    }
    const box = shot.getBoundingClientRect()
    shot.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 5}deg`)
    shot.style.setProperty('--rx', `${(0.5 - (event.clientY - box.top) / box.height) * 4}deg`)
  })
  // `pointerleave` does not bubble, so it is caught on the way down.
  document.addEventListener(
    'pointerleave',
    (event) => {
      if (event.target instanceof HTMLElement && event.target.classList.contains('shot')) {
        event.target.style.setProperty('--rx', '0deg')
        event.target.style.setProperty('--ry', '0deg')
      }
    },
    true
  )
}

/**
 * "On this page" (`PageToc`): a click glides to its heading, and the link of the section
 * being read is marked. That is the last heading past the top fifth of the screen, or the
 * last one at the end of the page, which may never get that high. It is worked out on
 * scroll, not by watching headings cross a line, so a fast scroll can't skip one.
 */
function pageToc() {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('nav[data-toc] a')]
  const headingOf = (link: HTMLAnchorElement) =>
    document.querySelector<HTMLElement>(`#${CSS.escape(decodeURIComponent(link.hash.slice(1)))}`)
  const headings = links.map(headingOf).filter((el) => el !== null)
  if (headings.length === 0) {
    return
  }
  for (const link of links) {
    link.addEventListener('click', (event) => {
      const heading = headingOf(link)
      if (
        !heading ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      event.preventDefault()
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
      heading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
      // A new history entry per click would make Back step through the outline.
      history.replaceState(history.state, '', link.hash)
    })
  }
  let queued = false
  const update = () => {
    queued = false
    const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2
    const line = innerHeight / 5
    const passed = headings.filter((el) => el.getBoundingClientRect().top <= line)
    const current = (atEnd ? headings.at(-1) : passed.at(-1)) ?? headings[0]
    for (const link of links) {
      if (link.hash === `#${current?.id}`) {
        link.setAttribute('aria-current', 'location')
      } else {
        link.removeAttribute('aria-current')
      }
    }
  }
  const onScroll = () => {
    if (!queued) {
      queued = true
      requestAnimationFrame(update)
    }
  }
  update()
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll)
}

/** Plays the entrance of each figure in the page's HTML, such as a blog post's cover. */
function entrances() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-entrance]')) {
    reveal(el)
  }
}

const COUNT_FOR = 1100

/**
 * A number that counts up from zero the first time it scrolls into view (`CountUp` in
 * ui.tsx). It does not count when it is already on screen at load, or when the visitor
 * asks for reduced motion. Digits are grouped the page's way.
 */
function countUps() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return
  }
  const number = new Intl.NumberFormat(intlLocales[currentLanguage()])
  for (const el of document.querySelectorAll<HTMLElement>('[data-count]')) {
    const box = el.getBoundingClientRect()
    if (box.top < innerHeight && box.bottom > 0) {
      continue
    }
    const value = Number(el.dataset.count)
    // Off screen, so nobody sees it drop to zero before it counts.
    el.textContent = '0'
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) {
          return
        }
        seen.disconnect()
        const start = performance.now()
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / COUNT_FOR)
          // Ease out, so it slows into the final number.
          el.textContent = number.format(Math.round(value * (1 - (1 - t) ** 3)))
          if (t < 1) {
            requestAnimationFrame(tick)
          }
        }
        requestAnimationFrame(tick)
      },
      { threshold: 0.6 }
    )
    seen.observe(el)
  }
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
languageLinks()
consentBanner()
setupAnalytics(siteData()?.posthog ?? null)
// After the setup, which says whether there is anything to consent to.
cookieSettings()
getArakun()
questions()
tiltShots()
pageToc()
countUps()
entrances()
watchSectionViews()
forgetSupportChat()

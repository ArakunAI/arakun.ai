import { Link, useLocation } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { useEffect, useRef, useState } from 'react'
import { reopenConsent, useAnalytics } from '#/analytics'
import { DOCS_PATH, docPath, OPEN_DOCS_SEARCH } from '#/docs-data'
import { rememberLanguage, useSiteLanguage } from '#/i18n'
import { m } from '#/paraglide/messages'
import { site } from '#/site'
import { isTranslatedPage, languageNames, liveLanguages, localizePath } from '#/site-language'
import { SiteLink } from './site-link'
import { ButtonLink, useLatest } from './ui'

/** The hero raccoon sends this with `true` while it is on screen, and `false` once it is not. */
export const HERO_EVENT = 'arakun:hero-in-view'

/**
 * Sticky top bar with the raccoon in the brand.
 *
 * One raccoon per composition: while the hero's raccoon is on screen the small
 * one in the bar steps out, and it comes back once the hero has scrolled away.
 * Pages without a hero always show it.
 */
export function SiteNav() {
  const pathname = useLocation({ select: (l) => l.pathname })
  const onDocs = pathname === DOCS_PATH || pathname.startsWith(`${DOCS_PATH}/`)
  // The home page loads with its hero in view, so start hidden there: no flash before hydration.
  const [heroInView, setHeroInView] = useState(pathname === '/')

  // The hero reports itself. After a client-side navigation the new page can render after
  // the URL changes, so a lookup on the URL change would miss it.
  useEffect(() => {
    const seen = (e: Event) => setHeroInView((e as CustomEvent<boolean>).detail)
    addEventListener(HERO_EVENT, seen)
    return () => removeEventListener(HERO_EVENT, seen)
  }, [])

  const amberInView = useAmberInView(pathname)

  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)

  // A new page closes the menu. Links to the page you are on close it themselves.
  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger, not an input.
  useEffect(() => setMenuOpen(false), [pathname])

  useEffect(() => {
    if (!menuOpen) {
      return
    }
    // The menu covers the page, so the page must not take focus or clicks behind it.
    const behind = document.querySelectorAll('main, .sf')
    for (const el of behind) {
      el.setAttribute('inert', '')
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        menuButton.current?.focus()
      }
    }
    // Turning a tablet sideways can bring back the full bar, which has no menu button.
    const wide = matchMedia('(min-width: 641px)')
    const onWide = () => wide.matches && setMenuOpen(false)
    addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    return () => {
      for (const el of behind) {
        el.removeAttribute('inert')
      }
      removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
    }
  }, [menuOpen])

  return (
    <>
      <header className="sn" data-hero={heroInView} data-menu={menuOpen}>
        <div className="wrap">
          <Link className="brand" to="/">
            <span className="mark">
              <img alt="" height={28} src="/brand/app-icon.svg" width={28} />
            </span>
            <span>{site.name}</span>
          </Link>
          <nav aria-label={m.nav_label()}>
            <Link to="/features">{m.nav_features()}</Link>
            <Link className="pro" to="/pro">
              {m.nav_pro()}
            </Link>
            <Link className="bl" to="/blog">
              {m.nav_blog()}
            </Link>
            <Link className="cl" to="/changelog">
              {m.nav_changelog()}
            </Link>
            <Link className="ab" to="/about">
              {m.nav_about()}
            </Link>
            <Link className="co" to="/contact">
              {m.nav_contact()}
            </Link>
          </nav>
          {onDocs ? (
            <button
              aria-label={m.nav_search_docs()}
              className="sn-search"
              onClick={() => window.dispatchEvent(new Event(OPEN_DOCS_SEARCH))}
              type="button"
            >
              <svg
                aria-hidden="true"
                fill="none"
                height="18"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                width="18"
              >
                <path d="m21 21-4.34-4.34" />
                <circle cx="11" cy="11" r="8" />
              </svg>
            </button>
          ) : null}
          <ThemeToggle />
          <span className="ctas">
            <SiteLink className="btn docs" data-tone="ghost" href={docPath('index')}>
              {m.nav_docs()}
            </SiteLink>
            {/* One amber button per view: this one turns amber only when the page shows none. */}
            <ButtonLink to="/download" tone={amberInView ? 'ghost' : 'primary'}>
              {m.nav_download()}
            </ButtonLink>
          </span>
          <a className="gh" href={site.githubUrl}>
            <svg fill="currentColor" height="20" role="img" viewBox="0 0 16 16" width="20">
              <title>{m.nav_github()}</title>
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
          </a>
          <button
            aria-controls="site-menu"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? m.nav_menu_close() : m.nav_menu_open()}
            className="mb"
            onClick={() => setMenuOpen((o) => !o)}
            ref={menuButton}
            type="button"
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </header>
      {/* A sibling, not a child: the bar's entrance animation would make it the box the
          fixed menu is sized against. */}
      <MobileMenu close={() => setMenuOpen(false)} open={menuOpen} />
    </>
  )
}

// Labels are message functions, called at render, so the menu speaks the page's language.
const MENU_LINKS = [
  { to: '/features', label: m.nav_features },
  { to: '/pro', label: m.nav_pro },
  { to: '/download', label: m.nav_download },
  { to: '/blog', label: m.nav_blog },
  { to: '/changelog', label: m.nav_changelog },
  { to: '/about', label: m.nav_about },
  { to: '/contact', label: m.nav_contact },
] as const

const nr = (i: number) => String(i + 1).padStart(2, '0')

/**
 * The full-screen menu for narrow screens. It stays in the page while closed, so it can
 * animate both ways; `inert` keeps it out of reach until it opens.
 */
function MobileMenu({ open, close }: { open: boolean; close: () => void }) {
  const latest = useLatest()
  const docs = MENU_LINKS.length
  return (
    <div className="sm" data-open={open} id="site-menu" inert={!open}>
      <nav aria-label={m.nav_menu_label()}>
        {MENU_LINKS.map((l, i) => (
          <Link key={l.to} onClick={close} style={{ '--i': i } as CSSProperties} to={l.to}>
            <span className="n">{nr(i)}</span>
            {l.label()}
          </Link>
        ))}
        <SiteLink href={docPath('index')} onClick={close} style={{ '--i': docs } as CSSProperties}>
          <span className="n">{nr(docs)}</span>
          {m.nav_docs()}
        </SiteLink>
      </nav>
      <div className="foot" style={{ '--i': docs + 1 } as CSSProperties}>
        <ButtonLink onClick={close} to="/download">
          {m.nav_menu_download({ version: latest.version })}
        </ButtonLink>
        <a className="btn" data-tone="ghost" href={site.githubUrl}>
          GitHub
        </a>
        <span className="mono-label">{site.license}</span>
      </div>
    </div>
  )
}

/** Pages whose first screen has an amber button, so the bar's Download starts plain there. */
const AMBER_ON_LOAD = new Set(['/', '/download'])

/**
 * Whether an amber button of the page, outside the top bar, is on screen. It watches each
 * one, and looks again when the page's content changes, which also covers a client-side
 * navigation that renders after the URL changes.
 */
function useAmberInView(pathname: string) {
  const [inView, setInView] = useState(AMBER_ON_LOAD.has(pathname))
  useEffect(() => {
    const main = document.querySelector('main')
    if (!(main && 'IntersectionObserver' in window)) {
      return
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
    const changed = new MutationObserver(watch)
    changed.observe(main, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      changed.disconnect()
      seen.disconnect()
    }
  }, [])
  return inView
}

/**
 * Switches between dark and light and remembers the choice.
 * The first paint is set by the inline script in the root route, and the icon
 * follows the theme through CSS, so the button is right before the app hydrates.
 */
function ThemeToggle() {
  const toggle = () => {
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
  }
  return (
    <button aria-label={m.nav_theme()} className="tt" onClick={toggle} type="button">
      <svg
        aria-hidden="true"
        className="only-dark"
        fill="none"
        height="18"
        viewBox="0 0 24 24"
        width="18"
      >
        <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.75" />
        <path
          d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.75"
        />
      </svg>
      <svg
        aria-hidden="true"
        className="only-light"
        fill="none"
        height="18"
        viewBox="0 0 24 24"
        width="18"
      >
        <path
          d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.75"
        />
      </svg>
    </button>
  )
}

export function SiteFooter() {
  const latest = useLatest()
  return (
    <footer className="sf">
      <div className="wrap">
        <div className="top">
          <div className="id">
            <span className="nm">{site.name}</span>
            <p>{m.site_line()}</p>
          </div>
          <div className="col">
            <span>{m.footer_product()}</span>
            <Link to="/features">{m.nav_features()}</Link>
            <Link to="/download">{m.nav_download()}</Link>
            <Link to="/pro">{m.footer_pro()}</Link>
            <Link to="/blog">{m.nav_blog()}</Link>
            <Link to="/changelog">{m.nav_changelog()}</Link>
            <Link to="/about">{m.nav_about()}</Link>
            <Link to="/contact">{m.nav_contact()}</Link>
          </div>
          <div className="col">
            <span>{m.footer_learn()}</span>
            <SiteLink href={docPath('index')}>{m.nav_docs()}</SiteLink>
            <SiteLink href={docPath('the-arakun-command')}>{m.footer_arakun_command()}</SiteLink>
            <SiteLink href={docPath('keyboard-shortcuts')}>{m.footer_shortcuts()}</SiteLink>
            <Link to="/help">{m.nav_help()}</Link>
          </div>
          <div className="col">
            <span>{m.footer_guides()}</span>
            <Link to="/claude-code-desktop-app">{m.footer_claude_desktop()}</Link>
            <Link to="/claude-code-gui">{m.footer_claude_gui()}</Link>
            <Link to="/claude-code-linux">{m.footer_claude_linux()}</Link>
            <Link to="/claude-code-worktrees">{m.footer_claude_worktrees()}</Link>
          </div>
          <div className="col">
            <span>{m.footer_source()}</span>
            <a href={site.githubUrl}>GitHub</a>
            <a href={site.issuesUrl}>{m.footer_issues()}</a>
            <a href={site.licenseUrl}>{m.footer_license()}</a>
          </div>
        </div>
        <div className="legal">
          <span>arakun.ai</span>
          <span className="end">
            <LanguageSwitcher />
            <Link to="/privacy">{m.footer_privacy()}</Link>
            <CookieSettings />
            <span>
              {site.license} · v{latest.version}
            </span>
          </span>
        </div>
      </div>
    </footer>
  )
}

/**
 * The same page in each live language. Hidden while English is the only one, and on pages
 * that exist in English only. A plain link: the new language loads a new document. The
 * choice is remembered, so the Worker opens later visits in it (src/language-choice.ts).
 */
function LanguageSwitcher() {
  const language = useSiteLanguage()
  const { pathname, searchStr } = useLocation()
  if (liveLanguages.length < 2 || !isTranslatedPage(pathname)) {
    return null
  }
  return (
    <nav aria-label={m.footer_language()} className="langs">
      {liveLanguages.map((code) => (
        <a
          aria-current={code === language ? 'page' : undefined}
          href={localizePath(pathname, code) + searchStr}
          hrefLang={code}
          key={code}
          lang={code}
          onClick={() => rememberLanguage(code)}
        >
          {languageNames[code]}
        </a>
      ))}
    </nav>
  )
}

// Shown once PostHog is configured, so a visitor can change their answer to the banner.
function CookieSettings() {
  const { available } = useAnalytics()
  if (!available) {
    return null
  }
  return (
    <button onClick={reopenConsent} type="button">
      {m.footer_cookies()}
    </button>
  )
}

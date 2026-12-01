import { bodies } from 'virtual:docs/bodies'
import { ArrowLeft, ArrowRight, ChevronRight, Menu, Search, X } from 'lucide-static'
import type { MDXContent } from 'mdx/types'
import type { LazyExoticComponent, MouseEvent } from 'react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { DocsPageMeta } from '#/docs'
import { docsGroups, docsPages, groupOf, neighbours } from '#/docs'
import { docPath, OPEN_DOCS_SEARCH } from '#/docs-data'
import { InlineContact } from './contact'
import { DocsLink, docsMdxComponents, Icon, useMarker } from './docs-mdx'
import { DocsSearch } from './docs-search'
import { useGlideToHash } from './ui'

// One chunk per page (vite/docs.ts), so a page ships only its own text.
const loaded = new Map<string, MDXContent>()
const lazyBodies = new Map<string, LazyExoticComponent<MDXContent>>()

/** Loads a page's body before it renders. The routes' loaders call it. */
export async function loadDocsBody(slug: string) {
  const load = bodies[slug]
  if (load && !loaded.has(slug)) {
    loaded.set(slug, (await load()).default)
  }
}

/**
 * The loader fills `loaded`, so the body renders at once. A page the browser hydrates
 * from the server's HTML may not have run the loader there; then the body loads lazily
 * while React keeps the server's markup on screen.
 */
function bodyOf(slug: string): MDXContent | LazyExoticComponent<MDXContent> | undefined {
  const ready = loaded.get(slug)
  const load = bodies[slug]
  if (ready || !load) {
    return ready
  }
  let body = lazyBodies.get(slug)
  if (!body) {
    body = lazy(load)
    lazyBodies.set(slug, body)
  }
  return body
}

function Sidebar({
  current,
  onNavigate,
  onSearch,
}: {
  current: string
  onNavigate?: () => void
  onSearch: () => void
}) {
  return (
    <nav aria-label="Docs" className="dx-side">
      <button className="dx-search-field" onClick={onSearch} type="button">
        <Icon svg={Search} />
        <span>Search or ask</span>
        <kbd>⌘K</kbd>
      </button>
      {docsGroups.map((group) => (
        <div className="dx-group" key={group.group}>
          <p className="mono-label dx-group-label">{group.group}</p>
          <ul>
            {group.pages.map((slug) => (
              <li key={slug}>
                <DocsLink
                  aria-current={slug === current ? 'page' : undefined}
                  className="dx-side-link"
                  href={docPath(slug)}
                  onClick={onNavigate}
                >
                  {/* Its own element, so a page change can slide it to the new page. */}
                  {slug === current ? <span aria-hidden="true" className="dx-side-mark" /> : null}
                  {docsPages[slug]?.sidebarTitle ?? docsPages[slug]?.title}
                </DocsLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/**
 * The heading in view: the last one that has passed the top fifth of the screen. At the
 * end of the page it is the last heading, which may never get that high. It is worked out
 * on scroll, not by watching headings cross a line, so a fast scroll can't skip one.
 */
function useActiveHeading(toc: DocsPageMeta['toc']) {
  const [active, setActive] = useState(toc[0]?.id)
  useEffect(() => {
    const headings = toc
      .map((entry) => document.querySelector<HTMLElement>(`#${CSS.escape(entry.id)}`))
      .filter((el): el is HTMLElement => el !== null)
    let frame = 0
    const update = () => {
      frame = 0
      const atEnd =
        scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2
      const line = innerHeight / 5
      const passed = headings.filter((el) => el.getBoundingClientRect().top <= line)
      const current = atEnd ? headings.at(-1) : passed.at(-1)
      setActive(current?.id ?? toc[0]?.id)
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(update)
    }
    update()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [toc])
  return active
}

function TocList({ toc, active }: { active?: string; toc: DocsPageMeta['toc'] }) {
  const glide = useGlideToHash()
  const go = (event: MouseEvent<HTMLAnchorElement>) => {
    glide(event)
    flash(event.currentTarget.hash.slice(1))
  }
  return (
    <ol>
      {toc.map((entry) => (
        <li data-depth={entry.depth} key={entry.id}>
          <a
            aria-current={active === entry.id ? 'location' : undefined}
            href={`#${entry.id}`}
            onClick={go}
          >
            {entry.text}
          </a>
        </li>
      ))}
    </ol>
  )
}

/**
 * The heading a contents link leads to lights up once, so the eye finds it after the
 * scroll. `:target` can't do it: the router changes the hash without the browser noticing.
 */
function flash(id: string) {
  const heading = document.querySelector<HTMLElement>(`#${CSS.escape(decodeURIComponent(id))}`)
  if (!heading) {
    return
  }
  heading.removeAttribute('data-flash')
  // Read the layout, so the animation starts over when the same link is clicked twice.
  heading.getBoundingClientRect()
  heading.dataset.flash = 'true'
  heading.addEventListener('animationend', () => heading.removeAttribute('data-flash'), {
    once: true,
  })
}

function OnThisPage({ toc }: { toc: DocsPageMeta['toc'] }) {
  const active = useActiveHeading(toc)
  const ref = useRef<HTMLElement>(null)
  useMarker(ref, '[aria-current="location"]', active)
  return (
    <nav aria-label="On this page" className="dx-toc dx-marked" ref={ref}>
      <p className="mono-label dx-toc-title">On this page</p>
      <TocList active={active} toc={toc} />
    </nav>
  )
}

/** On a narrow screen the contents fold into the top of the page. */
function OnThisPageFolded({ toc }: { toc: DocsPageMeta['toc'] }) {
  return (
    <details className="dx-toc-folded">
      <summary>
        <span className="mono-label">On this page</span>
        <Icon className="dx-chevron" svg={ChevronRight} />
      </summary>
      <TocList toc={toc} />
    </details>
  )
}

function PrevNext({ slug }: { slug: string }) {
  const { prev, next } = neighbours(slug)
  return (
    <nav aria-label="Previous and next page" className="dx-pn">
      {prev ? (
        <DocsLink className="dx-pn-link" href={docPath(prev)}>
          <span className="mono-label">
            <Icon svg={ArrowLeft} /> Previous
          </span>
          <span className="dx-pn-title">{docsPages[prev]?.title}</span>
        </DocsLink>
      ) : (
        <span />
      )}
      {next ? (
        <DocsLink className="dx-pn-link" data-next="true" href={docPath(next)}>
          <span className="mono-label">
            Next <Icon svg={ArrowRight} />
          </span>
          <span className="dx-pn-title">{docsPages[next]?.title}</span>
        </DocsLink>
      ) : null}
    </nav>
  )
}

/** A docs page: the sidebar, the page and its contents, inside the site's own header and footer. */
export function DocsPage({ slug }: { slug: string }) {
  const page = docsPages[slug]
  const group = groupOf(slug)
  const Body = useMemo(() => bodyOf(slug), [slug])
  const [drawer, setDrawer] = useState(false)
  const [searching, setSearching] = useState(false)
  const side = useRef<HTMLElement>(null)
  // A page low in a long sidebar would be out of sight; scroll the sidebar, not the window.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new page finds its own link in the DOM.
  useEffect(() => {
    const col = side.current
    const link = col?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!(col && link)) {
      return
    }
    const top = link.getBoundingClientRect().top - col.getBoundingClientRect().top
    if (top < 0 || top + link.offsetHeight > col.clientHeight) {
      col.scrollTop += top - col.clientHeight / 3
    }
  }, [slug])
  const openSearch = () => {
    setDrawer(false)
    setSearching(true)
  }
  // ⌘K or Ctrl+K anywhere on a docs page, and the search button in the site header.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setDrawer(false)
        setSearching((open) => !open)
      }
    }
    const onOpen = () => {
      setDrawer(false)
      setSearching(true)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_DOCS_SEARCH, onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_DOCS_SEARCH, onOpen)
    }
  }, [])
  useEffect(() => {
    if (!drawer) {
      return
    }
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [drawer])
  if (!page) {
    return null
  }
  const showToc = page.toc.length > 1
  // The docs home lays itself out (docs/index.mdx), so it has no head of its own.
  const isHome = slug === 'index'

  return (
    <div className="dx">
      <div aria-hidden="true" className="read-progress" />
      <div className="dx-bar">
        <button
          aria-expanded={drawer}
          className="dx-bar-button"
          onClick={() => setDrawer(true)}
          type="button"
        >
          <Icon svg={Menu} />
          <span className="dx-crumb">
            {group && !isHome ? (
              <>
                {group.group} <Icon svg={ChevronRight} />
              </>
            ) : null}
            <strong>{page.title}</strong>
          </span>
        </button>
        <button
          aria-label="Search the docs"
          className="dx-bar-button"
          onClick={openSearch}
          type="button"
        >
          <Icon svg={Search} />
        </button>
      </div>

      <div className="dx-grid wrap">
        <aside className="dx-side-col" ref={side}>
          <Sidebar current={slug} onSearch={openSearch} />
        </aside>
        <article className="dx-article" data-home={isHome || undefined}>
          {isHome ? null : (
            <header className="dx-head">
              {group ? <p className="mono-label dx-eyebrow">{group.group}</p> : null}
              <h1>{page.title}</h1>
              <p className="dx-lead">{page.description}</p>
            </header>
          )}
          {showToc && !isHome ? <OnThisPageFolded toc={page.toc} /> : null}
          <div className="dx-body">
            {Body ? (
              <Suspense fallback={null}>
                <Body components={docsMdxComponents} />
              </Suspense>
            ) : null}
          </div>
          {isHome ? null : (
            <InlineContact
              actions={[
                { label: 'Something wrong here', topic: 'docs' },
                { label: 'Get help', topic: 'help' },
              ]}
              key={slug}
              lead="Tell us about a mistake on this page, or ask for help with Arakun."
              page={docPath(slug)}
              title="Did this page help?"
            />
          )}
          <PrevNext slug={slug} />
        </article>
        <aside className="dx-toc-col">
          {showToc && !isHome ? <OnThisPage toc={page.toc} /> : null}
        </aside>
      </div>

      {drawer ? (
        <div className="dx-drawer-wrap">
          <button
            aria-label="Close the menu"
            className="dx-drawer-backdrop"
            onClick={() => setDrawer(false)}
            tabIndex={-1}
            type="button"
          />
          <div aria-label="Docs" aria-modal="true" className="dx-drawer" role="dialog">
            <button
              aria-label="Close"
              className="dx-drawer-close"
              onClick={() => setDrawer(false)}
              type="button"
            >
              <Icon svg={X} />
            </button>
            <Sidebar current={slug} onNavigate={() => setDrawer(false)} onSearch={openSearch} />
          </div>
        </div>
      ) : null}
      <DocsSearch onClose={() => setSearching(false)} open={searching} />
    </div>
  )
}

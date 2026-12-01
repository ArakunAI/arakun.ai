import { createFileRoute, Link, useLocation } from '@tanstack/react-router'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { track } from '#/analytics'
import type { CategoryId } from '#/areas'
import { categories, categoryOf, isCategory } from '#/areas'
import type { ReleaseGroup } from '#/changelog'
import { byWeek, countByCategory, filterReleases, groupReleases, paceOf } from '#/changelog'
import { useCelebrate } from '#/components/celebrate-context'
import { InlineContact } from '#/components/contact'
import { Markdown } from '#/components/Markdown'
import {
  CountUp,
  DownloadButton,
  Eyebrow,
  InstallBand,
  StatusPill,
  step,
  useVisitorPlatform,
  Words,
} from '#/components/ui'
import type { TopicId } from '#/contact'
import type { Release } from '#/releases'
import { getReleases } from '#/releases'
import { innerPageHead } from '#/seo'
import { pages, site } from '#/site'

const page = pages.changelog

/**
 * The changelog. Its releases come from GitHub: see `releases.ts` for how they
 * are read and cached, `release-notes.ts` for the hand-written notes shown in place
 * of a release's GitHub notes, and `changelog.ts` for how the page groups them.
 */
export const Route = createFileRoute('/changelog')({
  // `now` comes from the same place as the releases, so the server and the browser
  // count the same number of days.
  // `?area=github` filters the page. It is read on the server too, so a filter link works
  // without JavaScript. Anything else in it is ignored.
  validateSearch: (search: Record<string, unknown>): { area?: CategoryId } =>
    // An explicit undefined: the router keeps a raw key the result leaves out.
    ({ area: isCategory(search.area) ? search.area : undefined }),
  loader: async () => ({ releases: await getReleases(), now: Date.now() }),
  head: () => innerPageHead(page),
  component: Changelog,
})

const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const shortDay = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
// Built from our own name only. A tag from GitHub never goes into a pattern: braces in it
// would make RegExp throw.
const NAME_PREFIX = new RegExp(`^${site.name}\\s+`, 'iu')
const LEADING_V = /^v/iu

/** True if a release name only repeats its tag, as in "Arakun v0.1.0", "v0.1.0" or "0.1.0". */
function repeatsTag(name: string, tag: string) {
  const version = (text: string) => text.replace(LEADING_V, '').toLowerCase()
  return version(name.replace(NAME_PREFIX, '')) === version(tag)
}

/** "Arakun v0.1.0" says nothing the version beside it doesn't: prefer the written title. */
function titleOf(release: Release) {
  return repeatsTag(release.name, release.tag)
    ? (release.note?.title ?? release.name)
    : release.name
}

/** One stroke glyph per category, drawn on a 24-unit grid. */
const ICONS: Record<CategoryId, string> = {
  agents:
    'M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5',
  sessions: 'M4 5h16v14H4zM4 9h16M10 5v4',
  servers: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01',
  github:
    'M6 4v10M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8c0 6-12 4-12 8',
  integrations: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  platforms: 'M3 5h13v10H3zM7 19h5M9.5 15v4M18 9h3v10h-3z',
  look: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4',
  privacy: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  fixes: 'M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
  other: 'M12 12h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
}

function CategoryIcon({ category }: { category: CategoryId }) {
  return (
    <svg aria-hidden="true" className="ic" fill="none" height="14" viewBox="0 0 24 24" width="14">
      <path
        d={ICONS[category]}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.75"
      />
    </svg>
  )
}

function ReleaseNotes({ release }: { release: Release }) {
  const { note } = release
  if (note) {
    return (
      <ul className="areas">
        {note.changes.map(([area, change], i) => (
          // An entry may name an area twice.
          // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes order.
          <li key={`${i}-${area}`}>
            <b>
              <CategoryIcon category={categoryOf(area)} />
              {area}
            </b>
            <span>{change}</span>
          </li>
        ))}
      </ul>
    )
  }
  if (release.body) {
    return <Markdown source={release.body} />
  }
  return <p className="none">This release has no written notes.</p>
}

/** Copies the link to a release, so it can be shared. */
function CopyLink({ tag }: { tag: string }) {
  const celebrate = useCelebrate()
  return (
    <button
      aria-label={`Copy the link to ${tag}`}
      className="re-link"
      onClick={(e) => {
        const button = e.currentTarget
        navigator.clipboard
          ?.writeText(`${site.url}${page.path}#${tag}`)
          .then(() => {
            track('changelog link copied', { tag })
            celebrate(
              button,
              { text: `Link to ${tag} copied.`, label: 'Copied', tone: 'success' },
              12
            )
          })
          .catch(() => undefined)
      }}
      title="Copy link"
      type="button"
    >
      <svg aria-hidden="true" fill="none" height="14" viewBox="0 0 24 24" width="14">
        <path
          d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.75"
        />
      </svg>
    </button>
  )
}

/** Version, date, pre-release pill and the link to copy, on one line. */
function Meta({ release }: { release: Release }) {
  return (
    <div className="re-meta">
      <a className="ver" href={`#${release.tag}`}>
        {release.tag}
      </a>
      {release.publishedAt ? (
        <time dateTime={release.publishedAt}>{day.format(new Date(release.publishedAt))}</time>
      ) : null}
      {release.prerelease ? <StatusPill label="Pre-release" tone="attention" /> : null}
      <CopyLink tag={release.tag} />
      <ReportLink tag={release.tag} />
    </div>
  )
}

/** The form at the end of the page opens on a release, through this. */
const ReportBug = createContext<(tag: string) => void>(() => undefined)

const REPORT_ID = 'report-bug'

/** Opens the bug form at the end of the page, about this release. */
function ReportLink({ tag }: { tag: string }) {
  const report = useContext(ReportBug)
  return (
    <a
      className="re-report mono-label"
      href={`#${REPORT_ID}`}
      onClick={(event) => {
        event.preventDefault()
        report(tag)
      }}
    >
      Report a bug in {tag}
    </a>
  )
}

/**
 * The bug form at the end of the page. A release's link opens it with that version, and
 * brings it into view.
 */
function useReportForm() {
  const [open, setOpen] = useState<TopicId | null>(null)
  const [version, setVersion] = useState<string | undefined>(undefined)
  const report = useCallback((tag: string) => {
    setVersion(tag.replace(LEADING_V, ''))
    setOpen('bug')
    requestAnimationFrame(() =>
      document
        .querySelector(`#${REPORT_ID}`)
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    )
  }, [])
  const onOpen = useCallback((topic: TopicId | null) => {
    // The plain button reports a bug in no release in particular.
    setVersion(undefined)
    setOpen(topic)
  }, [])
  return { open, version, report, onOpen }
}

/** A patch release: one line that opens to its changes. */
function Patch({ release }: { release: Release }) {
  return (
    <details className="re-patch" id={release.tag}>
      <summary>
        <span className="ver">{release.tag}</span>
        <span className="t">{titleOf(release)}</span>
        {release.publishedAt ? (
          <time dateTime={release.publishedAt}>
            {shortDay.format(new Date(release.publishedAt))}
          </time>
        ) : null}
        <svg
          aria-hidden="true"
          className="chev"
          fill="none"
          height="14"
          viewBox="0 0 24 24"
          width="14"
        >
          <path
            d="m9 6 6 6-6 6"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.75"
          />
        </svg>
      </summary>
      <div className="body">
        <ReleaseNotes release={release} />
        <div className="foot">
          <CopyLink tag={release.tag} />
          <ReportLink tag={release.tag} />
          <a className="more mono-label" href={release.url}>
            {release.tag} on GitHub
          </a>
        </div>
      </div>
    </details>
  )
}

function Patches({ group }: { group: ReleaseGroup }) {
  if (group.patches.length === 0) {
    return null
  }
  return (
    <div className="re-patches">
      <span className="mono-label">
        {group.patches.length === 1 ? 'Patch release' : `${group.patches.length} patch releases`}
      </span>
      {group.patches.map((patch) => (
        <Patch key={patch.tag} release={patch} />
      ))}
    </div>
  )
}

function ReleaseEntry({ group }: { group: ReleaseGroup }) {
  const { head } = group
  return (
    <article className="re" data-reveal="" id={head.tag}>
      <Meta release={head} />
      <h3>{titleOf(head)}</h3>
      <ReleaseNotes release={head} />
      <Patches group={group} />
      <a className="more mono-label" href={head.url}>
        {head.tag} on GitHub
      </a>
    </article>
  )
}

/** The newest release, in full, with the download beside it. */
function Latest({ group }: { group: ReleaseGroup }) {
  const { head } = group
  const platform = useVisitorPlatform()
  return (
    <section className="wrap cl-latest" data-section="changelog-latest">
      <article className="card rise" id={head.tag} style={step(1, 300)}>
        <div className="re-meta">
          <span className="live mono-label">Latest</span>
          <a className="ver" href={`#${head.tag}`}>
            {head.tag}
          </a>
          {head.publishedAt ? (
            <time dateTime={head.publishedAt}>{day.format(new Date(head.publishedAt))}</time>
          ) : null}
          {head.prerelease ? <StatusPill label="Pre-release" tone="attention" /> : null}
          <CopyLink tag={head.tag} />
          <ReportLink tag={head.tag} />
        </div>
        <h2>{titleOf(head)}</h2>
        <ReleaseNotes release={head} />
        <Patches group={group} />
        <div className="get">
          <DownloadButton platform={platform} />
          <p>Already on {site.name}? It updates itself when you quit.</p>
          <a className="more mono-label" href={head.url}>
            {head.tag} on GitHub
          </a>
        </div>
      </article>
    </section>
  )
}

const weekLabel = (start: string) =>
  start ? `Week of ${shortDay.format(new Date(`${start}T00:00:00Z`))}` : 'Earlier'

/**
 * Opens the patch release the address points at, which a closed `<details>` would
 * hide, and scrolls to it. Runs on load and on every link within the site, such as the
 * ship log on the About page.
 */
function useOpenTarget() {
  const hash = useLocation({ select: (location) => location.hash })
  useEffect(() => {
    const show = (id: string) => {
      const target = id ? document.querySelector(`#${CSS.escape(decodeURIComponent(id))}`) : null
      if (target instanceof HTMLDetailsElement && !target.open) {
        target.open = true
        target.scrollIntoView({ block: 'start' })
      }
    }
    // The router's hash has no '#'.
    show(hash)
    const onHash = () => show(location.hash.slice(1))
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [hash])
}

/**
 * Links, not buttons: each one is the address of the filtered page, so it works before
 * JavaScript loads and can be shared. Categories without changes are left out.
 */
function AreaFilter({ releases, area }: { releases: Release[]; area?: CategoryId }) {
  const counts = countByCategory(releases)
  const list = useRef<HTMLUListElement>(null)
  // On a phone the chips are one row that scrolls sideways: bring the chosen one into view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new area means a new chip to show.
  useEffect(() => {
    const row = list.current
    const active = row?.querySelector<HTMLElement>('[data-active]')
    if (row && active && row.scrollWidth > row.clientWidth) {
      row.scrollLeft = active.offsetLeft - row.offsetLeft - 24
    }
  }, [area])
  return (
    <nav aria-label="Filter by area" className="wrap cl-filter rise" style={step(1, 300)}>
      <ul className="chips" ref={list}>
        <li>
          <Link
            aria-current={area ? undefined : 'page'}
            className="chip"
            data-active={area ? undefined : 'true'}
            resetScroll={false}
            search={{}}
            to="/changelog"
          >
            All
          </Link>
        </li>
        {categories
          .filter((category) => counts.has(category.id))
          .map((category) => (
            <li key={category.id}>
              <Link
                aria-current={area === category.id ? 'page' : undefined}
                className="chip"
                data-active={area === category.id ? 'true' : undefined}
                onClick={() => track('changelog filter used', { area: category.id })}
                resetScroll={false}
                search={{ area: category.id }}
                to="/changelog"
              >
                <CategoryIcon category={category.id} />
                {category.label} <span className="chip-count">{counts.get(category.id)}</span>
              </Link>
            </li>
          ))}
      </ul>
    </nav>
  )
}

function Changelog() {
  const { releases, now } = Route.useLoaderData()
  const { area } = Route.useSearch()
  useOpenTarget()
  // A filter shows every matching release on its own, patches too, so none hides in a fold.
  const filtered = area ? filterReleases(releases, area) : null
  const [latest, ...rest] = groupReleases(releases)
  const weeks = filtered
    ? byWeek(filtered.map((release) => ({ head: release, patches: [] })))
    : byWeek(rest)
  const changes = filtered?.reduce((n, release) => n + (release.note?.changes.length ?? 0), 0)
  const label = categories.find((category) => category.id === area)?.label
  const pace = paceOf(releases, now)
  const first = releases.at(-1)
  const form = useReportForm()
  return (
    <ReportBug.Provider value={form.report}>
      <header className="ph wrap cl-head">
        <div className="rise">
          <Eyebrow fact={latest?.head.tag} label={page.label} />
        </div>
        <h1>
          <Words text={page.title} />
        </h1>
        {pace ? (
          <p className="rise pace" style={step(0, 380)}>
            <CountUp value={pace.releases} /> {pace.releases === 1 ? 'release' : 'releases'} in{' '}
            <CountUp value={pace.days} /> {pace.days === 1 ? 'day' : 'days'}, newest first.
          </p>
        ) : (
          <p className="rise" style={step(0, 380)}>
            {page.lead}
          </p>
        )}
      </header>

      <AreaFilter area={area} releases={releases} />

      {/* What a filter changes: it moves as one when the filter does (src/styles.css). */}
      <div className="cl-results">
        {latest && !filtered ? <Latest group={latest} /> : null}

        {filtered ? (
          <p aria-live="polite" className="wrap cl-count">
            {changes} {changes === 1 ? 'change' : 'changes'} in {label} across {filtered.length}{' '}
            {filtered.length === 1 ? 'release' : 'releases'}.{' '}
            <Link resetScroll={false} search={{}} to="/changelog">
              Show everything
            </Link>
          </p>
        ) : null}

        <section
          className="wrap cl-weeks"
          data-filtered={filtered ? '' : undefined}
          data-section="changelog-history"
        >
          {weeks.map((week) => {
            const count = week.groups.reduce((n, group) => n + 1 + group.patches.length, 0)
            return (
              <section className="cl-week" key={week.start || 'undated'}>
                <h2 className="wk">
                  <span>{weekLabel(week.start)}</span>
                  <span className="n mono-label">
                    {count} {count === 1 ? 'release' : 'releases'}
                  </span>
                </h2>
                <div className="list">
                  {week.groups.map((group) => (
                    <ReleaseEntry group={group} key={group.head.tag} />
                  ))}
                </div>
              </section>
            )
          })}
          {first && !filtered ? (
            <p className="re-end">
              {first.publishedAt
                ? `That is the whole history, back to ${first.tag} on ${day.format(new Date(first.publishedAt))}.`
                : 'That is the whole history.'}
            </p>
          ) : null}
        </section>
      </div>

      <div className="wrap">
        <InlineContact
          actions={[{ label: 'Report a bug', topic: 'bug' }]}
          id={REPORT_ID}
          lead={
            form.version
              ? `About v${form.version}. Tell us what you did and what happened.`
              : 'Something broke after an update? Tell us what you did and what happened.'
          }
          onOpen={form.onOpen}
          open={form.open}
          title="Found a bug?"
          version={form.version}
        />
      </div>

      <InstallBand />
    </ReportBug.Provider>
  )
}

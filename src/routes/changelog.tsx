import { createFileRoute, useLocation } from '@tanstack/react-router'
import { useEffect } from 'react'
import { track } from '#/analytics'
import type { ReleaseGroup } from '#/changelog'
import { byWeek, groupReleases, paceOf } from '#/changelog'
import { useCelebrate } from '#/components/celebrate-context'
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

function ReleaseNotes({ release }: { release: Release }) {
  const { note } = release
  if (note) {
    return (
      <ul className="areas">
        {note.changes.map(([area, change], i) => (
          // An entry may name an area twice.
          // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes order.
          <li key={`${i}-${area}`}>
            <b>{area}</b>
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
    </div>
  )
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

function Changelog() {
  const { releases, now } = Route.useLoaderData()
  useOpenTarget()
  const [latest, ...rest] = groupReleases(releases)
  const weeks = byWeek(rest)
  const pace = paceOf(releases, now)
  const first = releases.at(-1)
  return (
    <>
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

      {latest ? <Latest group={latest} /> : null}

      <section className="wrap cl-weeks" data-section="changelog-history">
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
        {first ? (
          <p className="re-end">
            {first.publishedAt
              ? `That is the whole history, back to ${first.tag} on ${day.format(new Date(first.publishedAt))}.`
              : 'That is the whole history.'}
          </p>
        ) : null}
      </section>

      <InstallBand />
    </>
  )
}

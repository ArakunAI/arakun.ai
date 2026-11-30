import { Link } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import type { Release } from '#/releases'
import { RaccoonSpot } from './raccoon-art'
import { CountUp } from './ui'

const DAY_MS = 24 * 60 * 60 * 1000
// The server and the browser must write dates the same way, or hydration fails.
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const long = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })
/** v0.10.0, v0.20.0 and so on: the releases the ship log names, besides the first and the newest. */
const ROUND = /^v\d+\.[1-9]\d*0\.0$/u

interface Shipped {
  at: string
  /** Days since the first release, counted in UTC calendar days. */
  day: number
  named: boolean
  prerelease: boolean
  tag: string
  title: string
}

/**
 * Every release with a date, oldest first, placed on the day it came out. Days are counted
 * from the first release to the newest, not to today, so the server and the browser agree.
 * Undefined when GitHub could not be reached and only fallback releases are known.
 */
function shipLogOf(releases: Release[]) {
  const dated = releases
    .filter((release) => release.publishedAt !== null)
    .sort((a, b) => (a.publishedAt ?? '').localeCompare(b.publishedAt ?? ''))
  const stable = dated.filter((release) => !release.prerelease)
  const first = stable.at(0)
  const newest = stable.at(-1)
  if (!(first?.publishedAt && newest?.publishedAt)) {
    return
  }
  const dayOf = (iso: string) => Math.floor(Date.parse(iso) / DAY_MS)
  const start = dayOf(first.publishedAt)
  const shipped: Shipped[] = dated
    .filter((release) => dayOf(release.publishedAt ?? '') >= start)
    .map((release) => {
      const at = release.publishedAt ?? ''
      return {
        tag: release.tag,
        at,
        day: dayOf(at) - start,
        prerelease: release.prerelease,
        title:
          release.note?.title ??
          (release.prerelease ? 'A nightly build of main' : 'See what changed'),
        named: release === first || release === newest || ROUND.test(release.tag),
      }
    })
  return {
    shipped,
    days: dayOf(newest.publishedAt) - start + 1,
    releases: stable.length,
    nightlies: shipped.filter((release) => release.prerelease).length,
    newest: newest.tag,
  }
}

/** Near either end of the track, a tip opens inward so it stays on screen. */
function edgeOf(day: number, days: number) {
  if (day > days - 4) {
    return 'end'
  }
  if (day < 3) {
    return 'start'
  }
}

/** Under a named release: what makes it worth a name. */
function captionOf(release: Shipped, newest: string) {
  if (release.tag === newest) {
    return 'Newest'
  }
  if (release.day === 0) {
    return 'First commit'
  }
  return short.format(new Date(release.at))
}

function Dot({ release, days, newest }: { release: Shipped; days: number; newest: boolean }) {
  const label = `${release.tag}, ${long.format(new Date(release.at))}: ${release.title}`
  return (
    <Link
      aria-label={label}
      className="dot"
      data-edge={edgeOf(release.day, days)}
      data-newest={newest ? '' : undefined}
      data-pre={release.prerelease ? '' : undefined}
      hash={release.tag}
      to="/changelog"
    >
      <span aria-hidden="true" className="tip">
        <b>{release.tag}</b>
        <time dateTime={release.at}>{short.format(new Date(release.at))}</time>
        <span>{release.title}</span>
      </span>
    </Link>
  )
}

/**
 * The about page's proof that we ship: one dot per release, stacked on the day it came out.
 * The track draws and the days fill in as it scrolls into view (CSS scroll timeline, see
 * `.ship` in styles.css). Phones get the milestones as a list instead.
 */
export function ShipLog({ releases }: { releases: Release[] }) {
  const log = shipLogOf(releases)
  if (!log) {
    return <Milestones more={0} named={[]} />
  }
  const { shipped, days, newest } = log
  const columns = Array.from({ length: days }, (_, day) =>
    shipped.filter((release) => release.day === day)
  )
  const named = shipped.filter((release) => release.named)
  const unnamed = log.releases - named.length

  return (
    <>
      <p className="ship-count">
        <span>
          <CountUp value={log.releases} /> releases
        </span>{' '}
        <span className="in">
          in <CountUp value={days} /> days
        </span>
      </p>
      {log.nightlies > 0 ? (
        <p className="ship-note mono-label">
          Plus {log.nightlies} nightly {log.nightlies === 1 ? 'build' : 'builds'}, the small dots
        </p>
      ) : null}

      <div className="ship" style={{ '--days': days } as CSSProperties}>
        {columns.map((column, day) => (
          <div
            className="ship-day"
            // biome-ignore lint/suspicious/noArrayIndexKey: one column per day, in order, never moved.
            key={day}
            style={{ gridColumn: day + 2, '--p': days > 1 ? day / (days - 1) : 0 } as CSSProperties}
          >
            {column.map((release) => (
              <Dot
                days={days}
                key={release.tag}
                newest={release.tag === newest}
                release={release}
              />
            ))}
            {/* Last, so it lands on top of the stack (the column runs bottom up). */}
            {column.some((release) => release.tag === newest) ? (
              <RaccoonSpot className="ship-rk" size={44} />
            ) : null}
          </div>
        ))}
        <span className="ship-gap" />
        <span className="ship-axis" />
        <span className="ship-label" data-first="" style={{ gridColumn: 1 }}>
          <b>We meet</b>
          <span>Oct 2026</span>
        </span>
        {named.map((release) => (
          <span
            className="ship-label"
            data-newest={release.tag === newest ? '' : undefined}
            key={release.tag}
            style={{ gridColumn: release.day + 2 }}
          >
            <b>{release.tag}</b>
            <span>{captionOf(release, newest)}</span>
          </span>
        ))}
      </div>

      <Milestones more={unnamed} named={named} newest={newest} />
    </>
  )
}

/** The ship log on a phone, and everywhere when GitHub could not be reached. */
function Milestones({ named, more, newest }: { named: Shipped[]; more: number; newest?: string }) {
  return (
    <ol className="ship-list" data-only={named.length > 0 ? 'narrow' : undefined}>
      <li>
        <time>October 2026</time>
        <h3>We meet</h3>
        <p>Online, in the PostHog developer community.</p>
      </li>
      {named.map((release) => (
        <li data-now={release.tag === newest ? '' : undefined} key={release.tag}>
          <time dateTime={release.at}>{long.format(new Date(release.at))}</time>
          <h3>{release.day === 0 ? `The first commit, and ${release.tag}` : release.tag}</h3>
          <p>
            <Link hash={release.tag} to="/changelog">
              {release.title}
            </Link>
          </p>
        </li>
      ))}
      {named.length > 0 ? null : (
        <li>
          <time dateTime="2026-11-14">November 14, 2026</time>
          <h3>The first commit</h3>
          <p>And v0.1.0 on GitHub the same day.</p>
        </li>
      )}
      <li className="more">
        <Link to="/changelog">
          {more > 0 ? `+${more} more releases in the changelog` : 'Every release in the changelog'}
        </Link>
      </li>
    </ol>
  )
}

const AWAKE_FROM = 7
const AWAKE_UNTIL = 23

function readClock(timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(new Date())
  const hour = Number(parts.find((part) => part.type === 'hour')?.value)
  const minute = parts.find((part) => part.type === 'minute')?.value
  return {
    time: `${String(hour).padStart(2, '0')}:${minute}`,
    awake: hour >= AWAKE_FROM && hour < AWAKE_UNTIL,
  }
}

/**
 * The time where a team member lives, and whether they are likely awake. Shown only in the
 * browser, after hydration: the server cannot know the visitor's "now". Its space is
 * reserved in CSS, so nothing moves when it appears.
 */
export function LocalTime({ timeZone }: { timeZone: string }) {
  const [clock, setClock] = useState<ReturnType<typeof readClock> | null>(null)
  useEffect(() => {
    setClock(readClock(timeZone))
    const timer = setInterval(() => {
      if (!document.hidden) {
        setClock(readClock(timeZone))
      }
    }, 20_000)
    return () => clearInterval(timer)
  }, [timeZone])
  return (
    <span className="clock mono-label" data-awake={clock ? String(clock.awake) : undefined}>
      {clock ? (
        <>
          <i aria-hidden="true" />
          {clock.time} there, {clock.awake ? 'awake' : 'asleep'}
        </>
      ) : null}
    </span>
  )
}

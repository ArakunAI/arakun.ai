import type { CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import { useSiteLanguage } from '#/components/use-site-language'
import { docPath } from '#/docs-path'
import { m } from '#/paraglide/messages'
import type { Release } from '#/releases'
import { rich } from '#/rich'
import { intlLocales } from '#/site-language'
import { RaccoonSpot } from './raccoon-art'
import { SiteLink } from './site-link'
import { CountUp } from './ui'

const DAY_MS = 24 * 60 * 60 * 1000

const changelogAt = (tag: string) => `${docPath('changelog')}#${tag}`

/**
 * Date formats in the page's language. UTC, so the server and the browser write dates the
 * same way and hydration matches.
 */
function useDates() {
  const locale = intlLocales[useSiteLanguage()]
  return {
    short: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' }),
    long: new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }),
    month: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    shortMonth: new Intl.DateTimeFormat(locale, {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }),
  }
}

type Dates = ReturnType<typeof useDates>

/** The month we met, for the start of the ship log. */
const MET = new Date('2026-10-01T00:00:00Z')
/** The day of the first commit, for when GitHub could not be reached. */
const FIRST_COMMIT = '2026-11-14'
const FIRST_TAG = 'v0.1.0'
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
        // A release's title stays English, like the changelog in the docs.
        title:
          release.title ?? (release.prerelease ? m.about_ship_nightly() : m.about_ship_changes()),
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
function captionOf(release: Shipped, newest: string, dates: Dates) {
  if (release.tag === newest) {
    return m.about_ship_newest()
  }
  if (release.day === 0) {
    return m.about_ship_first_commit()
  }
  return dates.short.format(new Date(release.at))
}

function Dot({
  release,
  days,
  newest,
  dates,
}: {
  release: Shipped
  days: number
  newest: boolean
  dates: Dates
}) {
  const label = `${release.tag}, ${dates.long.format(new Date(release.at))}: ${release.title}`
  return (
    <SiteLink
      aria-label={label}
      className="dot"
      data-edge={edgeOf(release.day, days)}
      data-newest={newest ? '' : undefined}
      data-pre={release.prerelease ? '' : undefined}
      href={changelogAt(release.tag)}
    >
      <span aria-hidden="true" className="tip">
        <b>{release.tag}</b>
        <time dateTime={release.at}>{dates.short.format(new Date(release.at))}</time>
        <span>{release.title}</span>
      </span>
    </SiteLink>
  )
}

/**
 * The about page's proof that we ship: one dot per release, stacked on the day it came out.
 * The track draws and the days fill in as it scrolls into view (CSS scroll timeline, see
 * `.ship` in styles.css). Phones get the milestones as a list instead.
 */
export function ShipLog({ releases }: { releases: Release[] }) {
  const dates = useDates()
  const log = shipLogOf(releases)
  if (!log) {
    return <Milestones dates={dates} more={0} named={[]} />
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
          {rich(m.about_ship_releases({ count: log.releases }), {
            n: () => <CountUp value={log.releases} />,
          })}
        </span>{' '}
        <span className="in">
          {rich(m.about_ship_days({ count: days }), { n: () => <CountUp value={days} /> })}
        </span>
      </p>
      {log.nightlies > 0 ? (
        <p className="ship-note mono-label">
          {log.nightlies === 1
            ? m.about_ship_nightlies_one({ count: log.nightlies })
            : m.about_ship_nightlies_other({ count: log.nightlies })}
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
                dates={dates}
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
          <b>{m.about_ship_we_meet()}</b>
          <span>{dates.shortMonth.format(MET)}</span>
        </span>
        {named.map((release) => (
          <span
            className="ship-label"
            data-newest={release.tag === newest ? '' : undefined}
            key={release.tag}
            style={{ gridColumn: release.day + 2 }}
          >
            <b>{release.tag}</b>
            <span>{captionOf(release, newest, dates)}</span>
          </span>
        ))}
      </div>

      <Milestones dates={dates} more={unnamed} named={named} newest={newest} />
    </>
  )
}

/** The ship log on a phone, and everywhere when GitHub could not be reached. */
function Milestones({
  named,
  more,
  newest,
  dates,
}: {
  named: Shipped[]
  more: number
  newest?: string
  dates: Dates
}) {
  return (
    <ol className="ship-list" data-only={named.length > 0 ? 'narrow' : undefined}>
      <li>
        <time>{dates.month.format(MET)}</time>
        <h3>{m.about_ship_we_meet()}</h3>
        <p>{m.about_ship_met_where()}</p>
      </li>
      {named.map((release) => (
        <li data-now={release.tag === newest ? '' : undefined} key={release.tag}>
          <time dateTime={release.at}>{dates.long.format(new Date(release.at))}</time>
          <h3>{release.day === 0 ? m.about_ship_first_and({ tag: release.tag }) : release.tag}</h3>
          <p>
            <SiteLink href={changelogAt(release.tag)}>{release.title}</SiteLink>
          </p>
        </li>
      ))}
      {named.length > 0 ? null : (
        <li>
          <time dateTime={FIRST_COMMIT}>{dates.long.format(new Date(FIRST_COMMIT))}</time>
          <h3>{m.about_ship_first()}</h3>
          <p>{m.about_ship_first_text({ tag: FIRST_TAG })}</p>
        </li>
      )}
      <li className="more">
        <SiteLink href={docPath('changelog')}>
          {more > 0 ? m.about_ship_more({ count: more }) : m.about_ship_all()}
        </SiteLink>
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
          {clock.awake
            ? m.about_clock_awake({ time: clock.time })
            : m.about_clock_asleep({ time: clock.time })}
        </>
      ) : null}
    </span>
  )
}

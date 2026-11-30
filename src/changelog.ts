import type { CategoryId } from '#/areas'
import { categoryOf } from '#/areas'
import type { Release } from '#/releases'
import { site } from '#/site'

/**
 * How the changelog page arranges releases: the newest release on top, the rest by week,
 * and each patch release folded under the minor release it fixes.
 *
 * Plain functions, so they run the same on the server and in the browser.
 */

/** A minor release and the patch releases that came after it, newest first. */
export interface ReleaseGroup {
  head: Release
  patches: Release[]
}

export interface Week {
  groups: ReleaseGroup[]
  /** Monday of the week, as `YYYY-MM-DD` in UTC; empty for releases without a date. */
  start: string
}

const STABLE = /^v?(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)$/u

/** `0.16` for `v0.16.1`, or null for a tag that is not a plain version, such as a pre-release. */
function lineOf(tag: string): { line: string; patch: number } | null {
  const match = STABLE.exec(tag)?.groups
  if (!match) {
    return null
  }
  return { line: `${match.major}.${match.minor}`, patch: Number(match.patch) }
}

/**
 * Groups releases, given newest first as `releases.ts` returns them. A patch release
 * folds under its minor release only when that minor is in the list; otherwise it stands
 * on its own, so nothing is ever hidden. Groups keep the order of their minor release.
 */
export function groupReleases(releases: Release[]): ReleaseGroup[] {
  const minors = new Map<string, ReleaseGroup>()
  for (const release of releases) {
    const version = lineOf(release.tag)
    if (version?.patch === 0 && !release.prerelease) {
      minors.set(version.line, { head: release, patches: [] })
    }
  }
  const groups: ReleaseGroup[] = []
  for (const release of releases) {
    const version = lineOf(release.tag)
    const minor = version ? minors.get(version.line) : undefined
    if (minor && minor.head === release) {
      groups.push(minor)
    } else if (minor && version && version.patch > 0 && !release.prerelease) {
      minor.patches.push(release)
    } else {
      groups.push({ head: release, patches: [] })
    }
  }
  return groups
}

const DAY = 24 * 60 * 60 * 1000

/** Monday of the week `iso` falls in, in UTC, as `YYYY-MM-DD`. */
export function weekOf(iso: string): string {
  const date = new Date(iso)
  // getUTCDay: Sunday is 0. Monday starts the week.
  const sinceMonday = (date.getUTCDay() + 6) % 7
  const monday = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - sinceMonday * DAY
  )
  return monday.toISOString().slice(0, 10)
}

/** Groups in weeks, newest week first. Undated releases (only known from `release-notes.ts` without a date) go last. */
export function byWeek(groups: ReleaseGroup[]): Week[] {
  const weeks: Week[] = []
  for (const group of groups) {
    const start = group.head.publishedAt ? weekOf(group.head.publishedAt) : ''
    const last = weeks.at(-1)
    if (last && last.start === start) {
      last.groups.push(group)
    } else {
      weeks.push({ start, groups: [group] })
    }
  }
  return weeks
}

/** How many stable releases, and over how many days since the first one; null without dates. */
export function paceOf(
  releases: Release[],
  now: number
): { releases: number; days: number } | null {
  const stable = releases.filter((release) => !release.prerelease)
  const times = stable
    .map((release) => (release.publishedAt ? Date.parse(release.publishedAt) : Number.NaN))
    .filter((time) => !Number.isNaN(time))
  if (times.length === 0) {
    return null
  }
  const days = Math.max(1, Math.ceil((now - Math.min(...times)) / DAY))
  return { releases: stable.length, days }
}

/** Every release in a group, newest first. */
export const releasesIn = (group: ReleaseGroup) => [...group.patches, group.head]

/**
 * The releases with changes in one category, each cut down to those changes. A release
 * whose notes are plain GitHub markdown has no areas, so a filter leaves it out.
 */
export function filterReleases(releases: Release[], category: CategoryId): Release[] {
  const kept: Release[] = []
  for (const release of releases) {
    const changes = release.note?.changes.filter(([area]) => categoryOf(area) === category)
    if (release.note && changes && changes.length > 0) {
      kept.push({ ...release, note: { ...release.note, changes } })
    }
  }
  return kept
}

/** How many changes each category has, for the counts on the filter. */
export function countByCategory(releases: Release[]): Map<CategoryId, number> {
  const counts = new Map<CategoryId, number>()
  for (const release of releases) {
    for (const [area] of release.note?.changes ?? []) {
      const category = categoryOf(area)
      counts.set(category, (counts.get(category) ?? 0) + 1)
    }
  }
  return counts
}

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
export function titleOf(release: Release) {
  return repeatsTag(release.name, release.tag)
    ? (release.note?.title ?? release.name)
    : release.name
}

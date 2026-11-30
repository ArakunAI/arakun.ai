/**
 * The changelog's filter categories. Release notes name an area in free text
 * ("Phone page", "Cloud", "PostHog"), and new names come with almost every release, so
 * the filter maps them onto a short fixed list. An entry still shows its own area name;
 * the category only picks the icon and the filter.
 *
 * A name not listed here goes to "Other". `areas.test.ts` fails on any name in
 * `release-notes.ts` that is not listed, and the release notes of the app list the rest:
 * add new names here when they appear.
 *
 * No imports, so the test runs it in plain Node.
 */

export const categories = [
  { id: 'agents', label: 'Agents' },
  { id: 'sessions', label: 'Sessions & tabs' },
  { id: 'servers', label: 'Servers' },
  { id: 'github', label: 'GitHub' },
  { id: 'integrations', label: 'Integrations' },
  { id: 'platforms', label: 'Platforms' },
  { id: 'look', label: 'Look & speed' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'fixes', label: 'Fixes' },
  { id: 'other', label: 'Other' },
] as const

export type CategoryId = (typeof categories)[number]['id']

const names: Record<Exclude<CategoryId, 'other'>, string[]> = {
  agents: [
    'Agents',
    'Artifacts',
    'Claude',
    'Command',
    'Models',
    'Running',
    'Sandbox',
    'Skills',
    'Worktrees',
  ],
  sessions: [
    'Branches',
    'Changes',
    'Composer',
    'Git',
    'Projects',
    'Sessions',
    'Shortcuts',
    'Sidebar',
    'Tabs',
  ],
  servers: ['Cloud', 'Computers', 'Relay', 'Servers', 'Teams'],
  github: ['GitHub'],
  integrations: ['Browser', 'Doop', 'Isometric', 'Linear', 'Marketplace', 'PostHog', 'Usage'],
  platforms: [
    'Android',
    'iOS',
    'Linux',
    'macOS',
    'Phone',
    'Phone apps',
    'Phone page',
    'Platforms',
    'Setup',
    'Updates',
    'Web',
    'Windows',
  ],
  look: ['Accessibility', 'App', 'Feedback', 'Help', 'Look', 'News', 'Settings', 'Speed'],
  privacy: ['Account', 'Privacy', 'Secrets', 'Sign-in'],
  fixes: ['Fixes'],
}

const byName = new Map<string, CategoryId>(
  Object.entries(names).flatMap(([id, list]) =>
    list.map((name) => [name.toLowerCase(), id as CategoryId] as const)
  )
)

/** The category of an area name, case-insensitive; "other" for a name not listed. */
export const categoryOf = (area: string): CategoryId =>
  byName.get(area.trim().toLowerCase()) ?? 'other'

/** True if `area` names a category in the list, so `?area=` from a link can be trusted. */
export const isCategory = (value: unknown): value is CategoryId =>
  categories.some((category) => category.id === value)

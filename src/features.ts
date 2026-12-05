import { docPath } from '#/docs-data'
import { m } from '#/paraglide/messages'
import { site } from '#/site'

/**
 * The features page and its Markdown copy (src/markdown.ts), grouped like the docs'
 * navigation. Each item says what a docs page explains, so keep them in step when a
 * page changes. `doc` is a page under docs.arakun.dev; `href` is a full link instead.
 * The text is in messages/ (feature_*), read when a page asks, in its language.
 */
export interface FeatureItem {
  body: string
  doc?: string
  href?: string
  title: string
}

export interface FeatureGroup {
  id: string
  items: FeatureItem[]
  lead: string
  title: string
}

type Text = () => string

const feature = (
  title: Text,
  body: Text,
  link: { doc: string } | { href: string }
): FeatureItem => ({
  get title() {
    return title()
  },
  get body() {
    return body()
  },
  ...link,
})

const group = (id: string, title: Text, lead: Text, items: FeatureItem[]): FeatureGroup => ({
  id,
  get title() {
    return title()
  },
  get lead() {
    return lead()
  },
  items,
})

const license = { license: site.license }

export const featureGroups: FeatureGroup[] = [
  group('run', m.feature_group_run_title, m.feature_group_run_lead, [
    feature(m.feature_start_session_title, m.feature_start_session_body, {
      doc: 'start-a-session',
    }),
    feature(m.feature_worktrees_title, m.feature_worktrees_body, { doc: 'projects-and-worktrees' }),
    feature(m.feature_sessions_title, m.feature_sessions_body, {
      doc: 'arrange-sessions-and-tabs',
    }),
    feature(m.feature_headless_title, m.feature_headless_body, { doc: 'headless-agents' }),
    feature(m.feature_memory_title, m.feature_memory_body, { doc: 'memory' }),
  ]),
  group('review', m.feature_group_review_title, m.feature_group_review_lead, [
    feature(m.feature_review_title, m.feature_review_body, { doc: 'review-the-work' }),
    feature(m.feature_check_title, m.feature_check_body, { doc: 'run-the-project-check' }),
    feature(m.feature_github_title, m.feature_github_body, { doc: 'github' }),
    feature(m.feature_drafts_title, m.feature_drafts_body, { doc: 'leave-a-review-draft' }),
  ]),
  group('notices', m.feature_group_notices_title, m.feature_group_notices_lead, [
    feature(m.feature_island_title, m.feature_island_body, { doc: 'dynamic-island' }),
    feature(m.feature_inbox_title, m.feature_inbox_body, { doc: 'inbox' }),
    feature(m.feature_phone_title, m.feature_phone_body, { doc: 'phone-remote' }),
  ]),
  group('palette', m.feature_group_palette_title, m.feature_group_palette_lead, [
    feature(m.feature_palette_title, m.feature_palette_body, { doc: 'the-palette' }),
    feature(m.feature_shortcuts_title, m.feature_shortcuts_body, { doc: 'keyboard-shortcuts' }),
    feature(m.feature_tabs_title, m.feature_tabs_body, { doc: 'more-tabs' }),
  ]),
  group('command', m.feature_group_command_title, m.feature_group_command_lead, [
    feature(m.feature_command_title, m.feature_command_body, { doc: 'the-arakun-command' }),
    feature(m.feature_pages_title, m.feature_pages_body, { doc: 'open-pages-and-files' }),
    feature(m.feature_terminals_title, m.feature_terminals_body, { doc: 'read-a-terminal' }),
    feature(m.feature_shrink_title, m.feature_shrink_body, { doc: 'shrink-command-output' }),
    feature(m.feature_fetch_title, m.feature_fetch_body, { doc: 'fetch-web-pages' }),
  ]),
  group('customize', m.feature_group_customize_title, m.feature_group_customize_lead, [
    feature(m.feature_customize_title, m.feature_customize_body, { doc: 'customize' }),
    feature(m.feature_redacted_title, m.feature_redacted_body, { doc: 'redacted-mode' }),
  ]),
  group('anywhere', m.feature_group_anywhere_title, () => m.feature_group_anywhere_lead(license), [
    feature(m.feature_server_title, m.feature_server_body, { doc: 'server' }),
    feature(m.feature_updates_title, m.feature_updates_body, { doc: 'updates' }),
    feature(m.feature_source_title, () => m.feature_source_body(license), { href: site.githubUrl }),
    feature(m.feature_telemetry_title, m.feature_telemetry_body, { doc: 'crash-reports' }),
  ]),
]

export const featureLink = (item: FeatureItem) => item.href ?? docPath(item.doc ?? 'index')
